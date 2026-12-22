"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.listCampaigns = listCampaigns;
exports.queueCampaign = queueCampaign;
const node_crypto_1 = require("node:crypto");
const reminder_delivery_service_1 = require("./reminder-delivery.service");
const reminder_template_service_1 = require("./reminder-template.service");
async function listCampaigns(request) {
    const denied = (0, reminder_delivery_service_1.authorizeReminder)(request);
    if (denied)
        return denied;
    try {
        const db = (0, reminder_delivery_service_1.reminderDB)();
        const params = new URL(request.url).searchParams;
        const campaignId = params.get("campaignId");
        if (campaignId) {
            if (!reminder_template_service_1.uuidPattern.test(campaignId))
                throw new Error("Invalid campaign ID.");
            const { data, error } = await db.from("email_reminder_deliveries").select("id,email,booking_id,status,error,sent_at").eq("campaign_id", campaignId).order("id").limit(2000);
            if (error)
                throw new Error("Could not load delivery history.");
            return Response.json({ deliveries: data }, { headers: { "Cache-Control": "no-store" } });
        }
        const { data: events, error: eventError } = await db.from("events").select("id,name,date").order("created_at", { ascending: false }).limit(1000);
        const { data: campaigns, error } = await db.from("email_reminder_campaigns").select("id,event_id,subject_template,scheduled_at,status,total_count,created_at").order("created_at", { ascending: false }).limit(30);
        const { data: worker } = await db.from("email_reminder_worker_state").select("last_run").eq("id", 1).maybeSingle();
        if (eventError || error)
            throw new Error("Could not load reminders. Run supabase/reminder-emails.sql and configure the service role key.");
        return Response.json({ events, campaigns, workerLastRun: worker?.last_run ?? null }, { headers: { "Cache-Control": "no-store" } });
    }
    catch (error) {
        return (0, reminder_delivery_service_1.reminderError)(error);
    }
}
async function queueCampaign(request) {
    const denied = (0, reminder_delivery_service_1.authorizeReminder)(request);
    if (denied)
        return denied;
    try {
        const input = await request.json();
        if (input.action === "cancel") {
            if (!reminder_template_service_1.uuidPattern.test(input.campaignId ?? ""))
                throw new Error("Invalid campaign ID.");
            const { error } = await (0, reminder_delivery_service_1.reminderDB)().rpc("cancel_email_reminder", { selected_campaign: input.campaignId });
            if (error)
                throw new Error("Could not cancel this reminder.");
            return Response.json({ success: true });
        }
        if (!["preview", "queue", "test"].includes(input.action))
            throw new Error("Unknown action.");
        const draft = (0, reminder_template_service_1.validateDraft)(input.draft);
        const fingerprint = (0, node_crypto_1.createHash)("sha256").update(JSON.stringify({ draft, scheduledAt: input.scheduledAt || null })).digest("hex");
        if (input.action === "queue") {
            if (!reminder_template_service_1.uuidPattern.test(input.requestId ?? ""))
                throw new Error("Invalid request ID.");
            const { data: existing, error } = await (0, reminder_delivery_service_1.reminderDB)().from("email_reminder_campaigns").select("id,fingerprint,total_count,scheduled_at").eq("id", input.requestId).maybeSingle();
            if (error)
                throw new Error("Could not check the submission. Check your database migration.");
            if (existing) {
                if (existing.fingerprint !== fingerprint)
                    throw new Error("This request ID was already used for different content.");
                return Response.json({ campaignId: existing.id, count: existing.total_count, scheduledAt: existing.scheduled_at });
            }
        }
        const prepared = await (0, reminder_delivery_service_1.prepareReminder)(draft);
        if (input.action === "preview") {
            const index = Number.isInteger(input.index) ? Math.max(0, Math.min(prepared.messages.length - 1, input.index)) : 0;
            const message = prepared.messages[index];
            let html = message.html;
            for (const asset of prepared.assets.filter(asset => message.inlineIds.includes(asset.id))) {
                const { data, error } = await (0, reminder_delivery_service_1.reminderStorage)().from("reminder-assets").createSignedUrl(asset.path, 600);
                if (error || !data)
                    throw new Error("Could not preview the inline image.");
                html = html.replaceAll(`cid:${asset.id}@aftr`, data.signedUrl.replaceAll("&", "&amp;"));
            }
            return Response.json({ count: prepared.messages.length, issues: prepared.issues, sample: { email: message.recipient.email, bookingId: message.recipient.values.booking_id, subject: message.subject, html, index }, assets: prepared.assets.map(({ id, name, mime, size }) => ({ id, name, mime, size })) });
        }
        if (prepared.issues.length)
            return Response.json({ error: "Some recipients have missing or unknown fields. Review the preview before sending.", issues: prepared.issues }, { status: 400 });
        if (input.action === "test") {
            const email = typeof input.testEmail === "string" ? input.testEmail.trim() : "";
            if (!reminder_template_service_1.emailPattern.test(email))
                throw new Error("Enter a valid test email address.");
            const message = prepared.messages[0];
            const transport = (0, reminder_delivery_service_1.reminderTransport)();
            try {
                const info = await transport.sendMail({ from: { name: "AFTR Events", address: process.env.SMTP_EMAIL }, to: email, subject: `[TEST] ${message.subject}`, html: message.html, text: message.text, attachments: await (0, reminder_delivery_service_1.mailAttachments)(draft.assetIds, message.inlineIds) });
                if (!info.accepted?.length)
                    throw new Error("SMTP did not accept the test email.");
            }
            finally {
                transport.close();
            }
            return Response.json({ success: true });
        }
        let sendAt;
        if (input.scheduledAt) {
            if (typeof input.scheduledAt !== "string")
                throw new Error("Invalid scheduled time.");
            const date = new Date(input.scheduledAt);
            if (!Number.isFinite(date.getTime()) || date.getTime() < Date.now() + 60000)
                throw new Error("Choose a scheduled time at least one minute in the future.");
            sendAt = date.toISOString();
        }
        else
            sendAt = new Date().toISOString();
        // Check configuration before creating a queue that cannot be delivered.
        (0, reminder_delivery_service_1.reminderTransport)().close();
        if (!process.env.REMINDER_CRON_SECRET || process.env.REMINDER_CRON_SECRET.length < 24)
            throw new Error("Configure REMINDER_CRON_SECRET and the scheduled worker before queueing reminders.");
        const { data: worker } = await (0, reminder_delivery_service_1.reminderDB)().from("email_reminder_worker_state").select("last_run").eq("id", 1).maybeSingle();
        if (!worker || Date.now() - new Date(worker.last_run).getTime() > 10 * 60000)
            throw new Error("The delivery worker has not checked in recently. Start the reminder worker before queueing emails.");
        const { data, error } = await (0, reminder_delivery_service_1.reminderDB)().rpc("queue_email_reminder", {
            campaign_id: input.requestId, selected_event: draft.eventId, content_fingerprint: fingerprint,
            subject_template: draft.subject, body_template: draft.body, send_at: sendAt,
            messages: prepared.messages.map(message => ({ key: message.recipient.key, email: message.recipient.email, booking_id: message.recipient.values.booking_id || null, subject: message.subject, html: message.html, text: message.text, asset_ids: draft.assetIds, inline_ids: message.inlineIds })),
        });
        if (error)
            throw new Error("Could not queue this reminder. Check the migration or whether this request ID was already used.");
        return Response.json({ campaignId: data, count: prepared.messages.length, scheduledAt: sendAt });
    }
    catch (error) {
        return (0, reminder_delivery_service_1.reminderError)(error);
    }
}
//# sourceMappingURL=campaigns.service.js.map