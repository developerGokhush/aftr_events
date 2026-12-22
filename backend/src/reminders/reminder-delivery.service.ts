import { createClient } from "@supabase/supabase-js";
import { timingSafeEqual, createHash } from "node:crypto";
import nodemailer from "nodemailer";
import { aftrDb } from "../database/database";
import { allowedOriginsConfig, isAllowedOrigin } from "../config/origin.config";
import { MAX_TOTAL_BYTES, type ReminderAsset, type ReminderDraft } from "@/shared/reminder-draft";
import { buildReminderRecipients, parseManualRecipients, renderReminder, type ReminderBooking } from "./reminder-template.service";

export function reminderStorage() {
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Configure SUPABASE_SERVICE_ROLE_KEY and the reminder SQL migration before using reminders.");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } }).storage;
}

export const reminderDB = aftrDb;

export function authorizeReminder(request: Request, cron = false) {
  const expected = process.env[cron ? "REMINDER_CRON_SECRET" : "REMINDER_ADMIN_KEY"];
  if (!expected || expected.length < 24) return Response.json({ error: "The reminder service is unavailable." }, { status: 503 });
  const value = request.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
  const hash = (value: string) => createHash("sha256").update(value).digest();
  if (!timingSafeEqual(hash(expected), hash(value))) return Response.json({ error: "Invalid admin key." }, { status: 401 });
  if (request.method !== "GET") {
    const origin = request.headers.get("origin");
    if (origin) {
      const allowed = process.env.AFTR_PUBLIC_ORIGIN ? allowedOriginsConfig() : new Set([new URL(request.url).origin]);
      if (!isAllowedOrigin(origin, allowed)) return Response.json({ error: "Cross-origin requests are not allowed." }, { status: 403 });
    }
  }
  return null;
}

export function reminderError(error: unknown) {
  console.error("AFTR reminder operation:", (error as NodeJS.ErrnoException).code ?? "operation failed");
  return Response.json({ error: error instanceof Error ? error.message : "Reminder operation failed. Check the database migration and server logs." }, { status: 400 });
}

export async function loadRecipients(draft: ReminderDraft) {
  const db = reminderDB();
  const { data: event, error } = await db.from("events").select("id,name,date,time,venue,location").eq("id", draft.eventId).single();
  if (error || !event) throw new Error("Event not found.");
  const manual = parseManualRecipients(draft.manualRecipients);
  const bookings: ReminderBooking[] = [];
  if (draft.includeBookings || manual.length) {
    for (let offset = 0; ; offset += 1000) {
      const { data, error } = await db.from("bookings").select("id,user_name,user_email,tickets").eq("event_id", draft.eventId).order("id").range(offset, offset + 999);
      if (error) throw new Error("Could not load event bookings.");
      bookings.push(...(data ?? []));
      if (!data || data.length < 1000) break;
    }
  }
  return buildReminderRecipients(event, bookings, draft, process.env.REMINDER_APP_URL || process.env.AFTR_PUBLIC_ORIGIN || "https://aftr.wtf");
}

export async function loadAssets(ids: string[]) {
  if (!ids.length) return [];
  const { data, error } = await reminderDB().from("email_reminder_assets").select("id,name,mime,size,path").in("id", ids);
  if (error || data?.length !== ids.length) throw new Error("Some attachments could not be found. Upload them again.");
  const assets = data as ReminderAsset[];
  if (assets.reduce((sum, asset) => sum + asset.size, 0) > MAX_TOTAL_BYTES) throw new Error("Attachments must total 10 MB or less.");
  return assets;
}

export async function prepareReminder(draft: ReminderDraft) {
  const recipients = await loadRecipients(draft);
  const assets = await loadAssets(draft.assetIds);
  const messages = recipients.map(recipient => ({ recipient, ...renderReminder(draft, recipient, assets) }));
  const issues = messages.filter(message => message.missing.length).map(message => ({ email: message.recipient.email, bookingId: message.recipient.values.booking_id, fields: message.missing }));
  return { messages, issues, assets };
}

export function reminderTransport() {
  const { SMTP_HOST, SMTP_PORT, SMTP_EMAIL, SMTP_PASSWORD } = process.env;
  if (!SMTP_HOST || !SMTP_EMAIL || !SMTP_PASSWORD) throw new Error("SMTP settings are not configured.");
  const port = Number(SMTP_PORT || 465);
  const secure = process.env.SMTP_SECURE ? process.env.SMTP_SECURE === "true" : port === 465;
  return nodemailer.createTransport({ host: SMTP_HOST, port, secure, requireTLS: !secure, auth: { user: SMTP_EMAIL, pass: SMTP_PASSWORD }, connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 15000, disableFileAccess: true, disableUrlAccess: true });
}

export async function mailAttachments(ids: string[], inlineIds: string[]) {
  const assets = await loadAssets(ids);
  const result = [];
  for (const asset of assets) {
    const { data, error } = await reminderStorage().from("reminder-assets").download(asset.path!);
    if (error || !data) throw new Error(`Could not load attachment ${asset.name}.`);
    result.push({ filename: asset.name, content: Buffer.from(await data.arrayBuffer()), contentType: asset.mime, ...(inlineIds.includes(asset.id) ? { cid: `${asset.id}@aftr`, contentDisposition: "inline" as const } : {}) });
  }
  return result;
}

export async function processReminderQueue(limit = 25) {
  const db = reminderDB();
  const transport = reminderTransport();
  let processed = 0;
  const deadline = Date.now() + 20000;
  try {
  for (let i = 0; i < limit && Date.now() < deadline; i++) {
    const { data, error } = await db.rpc("claim_email_reminder");
    if (error) throw new Error("Could not claim reminders. Run the reminder SQL migration.");
    const job = data?.[0];
    if (!job) break;
    let status = "failed", detail: string | null = null;
    try {
      const attachments = await mailAttachments(job.asset_ids, job.inline_ids);
      const { data: campaign, error: campaignError } = await db.from("email_reminder_campaigns").select("status").eq("id", job.campaign_id).single();
      if (campaignError) throw new Error("Could not verify reminder status.");
      if (campaign?.status === "cancelled") status = "cancelled";
      else {
        // Once SMTP begins, failure may be ambiguous; never automatically resend it.
        status = "uncertain";
        const info = await transport.sendMail({ from: { name: "AFTR Events", address: process.env.SMTP_EMAIL! }, to: job.email, subject: job.subject, html: job.html, text: job.text_body, attachments, messageId: `<${job.id}@aftr-reminders>` });
        if (!info.accepted?.length) throw new Error("SMTP did not accept the recipient.");
        status = "sent";
      }
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      detail = typeof code === "string" && /^[A-Z0-9_]{2,25}$/.test(code) ? `Delivery failed (${code}).` : "Delivery failed.";
    }
    const { error: finishError } = await db.rpc("finish_email_reminder", { delivery_id: job.id, claim_token: job.lease_token, delivery_status: status, delivery_error: detail });
    if (finishError) throw new Error("Could not record delivery result. Check delivery history before retrying.");
    processed++;
  }
  } finally { transport.close(); }
  return processed;
}
