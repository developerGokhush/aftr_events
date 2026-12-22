"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.saveSite = saveSite;
exports.saveContent = saveContent;
exports.manageContentListing = manageContentListing;
exports.reorderContent = reorderContent;
exports.updateEnquiry = updateEnquiry;
exports.redeemOffer = redeemOffer;
const request_context_1 = require("../common/http/request-context");
const organizer_session_service_1 = require("../auth/organizer-session.service");
const database_1 = require("../database/database");
const aftr_model_1 = require("../shared/aftr-model");
const public_content_service_1 = require("./public-content.service");
const browse_locations_service_1 = require("./browse-locations.service");
const saved = { message: "Saved." };
const failed = { error: "We couldn’t save the change. Check the database setup and try again." };
function fail(error) {
    console.error("AFTR organizer update:", error);
    return failed;
}
function contentListPath(kind, form, deleted = false) {
    const params = new URLSearchParams({ tab: "content", kind });
    const cafe = (0, aftr_model_1.textField)(form, "cafe_filter");
    if (kind === "offer" && aftr_model_1.uuidPattern.test(cafe))
        params.set("cafe", cafe);
    if (deleted)
        params.set("notice", "deleted");
    return `/admin?${params}`;
}
async function saveSite(form) {
    await (0, organizer_session_service_1.requireAdmin)();
    const content = Object.fromEntries(Object.keys(aftr_model_1.defaultSite).map(key => [key, (0, aftr_model_1.textField)(form, key, key === "about" ? 3000 : 500)]));
    if (!content.heroFirst || !content.heroAccent || !content.heroDescription || !content.about ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(content.contactEmail) || !(0, aftr_model_1.publicUrl)(content.instagram))
        return { error: "Complete the site copy, contact email and Instagram link." };
    try {
        const { error } = await (0, database_1.aftrDb)().from("aftr_site_settings").upsert({ id: true, content });
        if (error)
            throw error;
        (0, public_content_service_1.invalidateSite)();
        (0, request_context_1.revalidatePath)("/", "layout");
        return saved;
    }
    catch (error) {
        return fail(error);
    }
}
async function saveContent(form) {
    await (0, organizer_session_service_1.requireAdmin)();
    const read = (key, max) => (0, aftr_model_1.textField)(form, key, max);
    const id = read("id");
    const kind = aftr_model_1.contentKinds.find(item => item === read("kind"));
    const title = read("title", 160);
    const routeSlug = (read("slug", 140) || title).normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    const cafeId = read("cafe_id");
    const image = (0, aftr_model_1.publicUrl)(read("image_url", 1500));
    const link = (0, aftr_model_1.publicUrl)(read("link_url", 1500));
    const sort = Number(read("sort_order") || 0);
    if (!kind || !title || !routeSlug || (id && !aftr_model_1.uuidPattern.test(id)) || (kind === "offer" && !aftr_model_1.uuidPattern.test(cafeId)))
        return { error: "Enter a title, URL slug and a partner café for offers." };
    if ((read("image_url") && !image) || (read("link_url") && !link) || !Number.isInteger(sort) || Math.abs(sort) > 10000)
        return { error: "Check the links and sort order." };
    try {
        const db = (0, database_1.aftrDb)();
        if (kind === "offer") {
            const { data, error } = await db.from("aftr_content").select("id").eq("kind", "cafe").eq("id", cafeId).maybeSingle();
            if (error)
                throw error;
            if (!data)
                return { error: "Select a valid café." };
        }
        const values = {
            kind, title, slug: routeSlug, cafe_id: kind === "offer" ? cafeId : null, image_url: image, link_url: link,
            published: form.has("published"), description: read("description", 1200), details: read("details", 6000),
            label: read("label", 120), locality: read("locality", 120), sort_order: sort,
        };
        const update = db.from("aftr_content").update(values).eq("id", id).eq("kind", kind);
        const previousPublication = read("previous_published");
        if (previousPublication === "true" || previousPublication === "false")
            update.eq("published", previousPublication === "true");
        const { data, error } = id ? await update.select("id").maybeSingle() : await db.from("aftr_content").insert(values).select("id").single();
        if (error?.code === "23505")
            return { error: "Another item of this type already uses that slug." };
        if (error)
            throw error;
        if (!data)
            return { error: "This listing changed or was removed. Reload it before saving." };
        (0, public_content_service_1.invalidatePublicContent)();
        if (kind === "cafe")
            (0, browse_locations_service_1.invalidateBrowseLocations)();
        (0, request_context_1.revalidatePath)("/", "layout");
    }
    catch (error) {
        return fail(error);
    }
    (0, request_context_1.redirect)(contentListPath(kind, form));
}
async function manageContentListing(form, fixedKind) {
    await (0, organizer_session_service_1.requireAdmin)();
    const kind = fixedKind ?? aftr_model_1.contentKinds.find(value => value === form.get("kind"));
    const id = (0, aftr_model_1.textField)(form, "id");
    const intent = (0, aftr_model_1.textField)(form, "intent");
    if (!kind || !aftr_model_1.uuidPattern.test(id) || !["publish", "unpublish", "delete"].includes(intent))
        return { error: "Choose a valid listing action." };
    const label = aftr_model_1.contentEntryLabels[kind];
    try {
        const published = intent === "publish";
        const db = (0, database_1.aftrDb)().from("aftr_content");
        const mutation = intent === "delete" ? db.delete() : db.update({ published });
        const { data, error } = await mutation.eq("id", id).eq("kind", kind).eq("published", intent === "unpublish").select("id").maybeSingle();
        if (error?.code === "23503") {
            if (kind === "cafe")
                return { error: "This café has linked offers or reservations. Keep it unpublished to preserve those records." };
            if (kind === "offer")
                return { error: "This offer has claimed passes. Keep it unpublished to preserve those passes." };
            return { error: "This listing has linked records. Keep it unpublished to preserve them." };
        }
        if (error)
            throw error;
        if (!data)
            return { error: `This ${label} changed or was removed. Reload the list before trying again.` };
    }
    catch (error) {
        return fail(error);
    }
    (0, public_content_service_1.invalidatePublicContent)();
    if (kind === "cafe")
        (0, browse_locations_service_1.invalidateBrowseLocations)();
    (0, request_context_1.revalidatePath)("/", "layout");
    if (intent === "delete")
        (0, request_context_1.redirect)(contentListPath(kind, form, true));
    return { message: `${label[0].toUpperCase()}${label.slice(1)} ${intent === "publish" ? "published" : "unpublished"}.` };
}
async function reorderContent(form) {
    await (0, organizer_session_service_1.requireAdmin)();
    const kind = aftr_model_1.contentKinds.find(item => item === form.get("kind"));
    const positions = form.getAll("position");
    const previous = [];
    const order = [];
    for (const value of positions) {
        const [before, after, extra] = typeof value === "string" ? value.split(":") : [];
        if (!before || !after || extra !== undefined || !aftr_model_1.uuidPattern.test(before) || !aftr_model_1.uuidPattern.test(after)) {
            return { error: "Choose a valid content order." };
        }
        previous.push(before);
        order.push(after);
    }
    const ids = new Set(previous);
    if (!kind || ids.size < 2 || ids.size !== order.length || new Set(order).size !== ids.size || order.some(id => !ids.has(id))) {
        return { error: "Choose a valid content order." };
    }
    try {
        const client = await (0, database_1.postgresPool)().connect();
        try {
            await client.query("BEGIN");
            await client.query("SET LOCAL lock_timeout = '3s'");
            // Hold the list steady while comparing the editor's order and writing the new ranks.
            await client.query("LOCK TABLE public.aftr_content IN SHARE ROW EXCLUSIVE MODE");
            const { rows } = await client.query("SELECT id FROM public.aftr_content WHERE kind = $1 ORDER BY sort_order, title, id", [kind]);
            if (rows.length !== previous.length || rows.some(({ id }, index) => id !== previous[index])) {
                await client.query("ROLLBACK");
                (0, request_context_1.revalidatePath)("/admin");
                return { error: "The content list changed. Review the latest order and try again." };
            }
            await client.query(`
        UPDATE public.aftr_content AS content
        SET sort_order = (position.rank - 1)::integer
        FROM unnest($1::uuid[]) WITH ORDINALITY AS position(id, rank)
        WHERE content.id = position.id AND content.kind = $2
          AND content.sort_order <> position.rank - 1
      `, [order, kind]);
            await client.query("COMMIT");
        }
        catch (error) {
            await client.query("ROLLBACK");
            throw error;
        }
        finally {
            client.release();
        }
        (0, public_content_service_1.invalidatePublicContent)();
        (0, request_context_1.revalidatePath)("/", "layout");
        return { message: "Content order saved." };
    }
    catch (error) {
        return fail(error);
    }
}
async function updateEnquiry(form) {
    await (0, organizer_session_service_1.requireAdmin)();
    const id = (0, aftr_model_1.textField)(form, "id");
    const status = (0, aftr_model_1.textField)(form, "status");
    const previous = (0, aftr_model_1.textField)(form, "previous");
    if (!aftr_model_1.uuidPattern.test(id) || !Object.hasOwn(aftr_model_1.enquiryStatuses, status) || (previous && !Object.hasOwn(aftr_model_1.enquiryStatuses, previous))) {
        return { error: "Choose a valid status." };
    }
    try {
        const update = (0, database_1.aftrDb)().from("aftr_enquiries").update({ status }).eq("id", id).neq("kind", "Newsletter");
        if (previous)
            update.eq("status", previous);
        const { data, error } = await update.select("id").maybeSingle();
        if (error)
            throw error;
        (0, request_context_1.revalidatePath)("/admin");
        return data ? { message: "Enquiry status updated." } : { error: "The enquiry changed. Review its current status and try again." };
    }
    catch (error) {
        return fail(error);
    }
}
async function redeemOffer(form) {
    await (0, organizer_session_service_1.requireAdmin)();
    const id = (0, aftr_model_1.textField)(form, "code").replace(/^AFTR-OFFER:/i, "").toLowerCase();
    if (!aftr_model_1.uuidPattern.test(id))
        return { error: "Enter the complete offer pass code." };
    try {
        const { data, error } = await (0, database_1.aftrDb)().from("aftr_offer_claims").update({ redeemed_at: new Date().toISOString() }).eq("id", id)
            .is("redeemed_at", null).select("offer_title,cafe_title").maybeSingle();
        if (error)
            throw error;
        if (!data)
            return { error: "This pass was already redeemed or could not be found." };
        (0, request_context_1.revalidatePath)("/admin");
        return { message: `Redeemed ${data.offer_title} at ${data.cafe_title}.` };
    }
    catch (error) {
        return fail(error);
    }
}
//# sourceMappingURL=organizer-content.service.js.map