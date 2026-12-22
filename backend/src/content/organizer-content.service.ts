import { redirect, revalidatePath } from "../common/http/request-context";
import { requireAdmin } from "../auth/organizer-session.service";
import { aftrDb, postgresPool } from "../database/database";
import { contentEntryLabels, contentKinds, defaultSite, enquiryStatuses, publicUrl, textField, uuidPattern, type ContentKind } from "@/shared/aftr-model";
import type { FormResult } from "@/shared/aftr-forms";
import { invalidatePublicContent, invalidateSite } from "./public-content.service";
import { invalidateBrowseLocations } from "./browse-locations.service";

const saved: FormResult = { message: "Saved." };
const failed: FormResult = { error: "We couldn’t save the change. Check the database setup and try again." };

function fail(error: unknown) {
  console.error("AFTR organizer update:", error);
  return failed;
}

function contentListPath(kind: ContentKind, form: FormData, deleted = false) {
  const params = new URLSearchParams({ tab: "content", kind });
  const cafe = textField(form, "cafe_filter");
  if (kind === "offer" && uuidPattern.test(cafe)) params.set("cafe", cafe);
  if (deleted) params.set("notice", "deleted");
  return `/admin?${params}`;
}

export async function saveSite(form: FormData): Promise<FormResult> {
  await requireAdmin();
  const content = Object.fromEntries(Object.keys(defaultSite).map(key => [key, textField(form, key, key === "about" ? 3000 : 500)]));
  if (!content.heroFirst || !content.heroAccent || !content.heroDescription || !content.about ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(content.contactEmail) || !publicUrl(content.instagram)) return { error: "Complete the site copy, contact email and Instagram link." };
  try {
    const { error } = await aftrDb().from("aftr_site_settings").upsert({ id: true, content });
    if (error) throw error;
    invalidateSite();
    revalidatePath("/", "layout");
    return saved;
  } catch (error) {
    return fail(error);
  }
}

export async function saveContent(form: FormData): Promise<FormResult> {
  await requireAdmin();
  const read = (key: string, max?: number) => textField(form, key, max);
  const id = read("id");
  const kind = contentKinds.find(item => item === read("kind"));
  const title = read("title", 160);
  const routeSlug = (read("slug", 140) || title).normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const cafeId = read("cafe_id");
  const image = publicUrl(read("image_url", 1500));
  const link = publicUrl(read("link_url", 1500));
  const sort = Number(read("sort_order") || 0);
  if (!kind || !title || !routeSlug || (id && !uuidPattern.test(id)) || (kind === "offer" && !uuidPattern.test(cafeId))) return { error: "Enter a title, URL slug and a partner café for offers." };
  if ((read("image_url") && !image) || (read("link_url") && !link) || !Number.isInteger(sort) || Math.abs(sort) > 10000) return { error: "Check the links and sort order." };
  try {
    const db = aftrDb();
    if (kind === "offer") {
      const { data, error } = await db.from("aftr_content").select("id").eq("kind", "cafe").eq("id", cafeId).maybeSingle();
      if (error) throw error;
      if (!data) return { error: "Select a valid café." };
    }
    const values = {
      kind, title, slug: routeSlug, cafe_id: kind === "offer" ? cafeId : null, image_url: image, link_url: link,
      published: form.has("published"), description: read("description", 1200), details: read("details", 6000),
      label: read("label", 120), locality: read("locality", 120), sort_order: sort,
    };
    const update = db.from("aftr_content").update(values).eq("id", id).eq("kind", kind);
    const previousPublication = read("previous_published");
    if (previousPublication === "true" || previousPublication === "false") update.eq("published", previousPublication === "true");
    const { data, error } = id ? await update.select("id").maybeSingle() : await db.from("aftr_content").insert(values).select("id").single();
    if (error?.code === "23505") return { error: "Another item of this type already uses that slug." };
    if (error) throw error;
    if (!data) return { error: "This listing changed or was removed. Reload it before saving." };
    invalidatePublicContent();
    if (kind === "cafe") invalidateBrowseLocations();
    revalidatePath("/", "layout");
  } catch (error) {
    return fail(error);
  }
  redirect(contentListPath(kind, form));
}

export async function manageContentListing(form: FormData, fixedKind?: ContentKind): Promise<FormResult> {
  await requireAdmin();
  const kind = fixedKind ?? contentKinds.find(value => value === form.get("kind"));
  const id = textField(form, "id");
  const intent = textField(form, "intent");
  if (!kind || !uuidPattern.test(id) || !["publish", "unpublish", "delete"].includes(intent)) return { error: "Choose a valid listing action." };
  const label = contentEntryLabels[kind];

  try {
    const published = intent === "publish";
    const db = aftrDb().from("aftr_content");
    const mutation = intent === "delete" ? db.delete() : db.update({ published });
    const { data, error } = await mutation.eq("id", id).eq("kind", kind).eq("published", intent === "unpublish").select("id").maybeSingle();
    if (error?.code === "23503") {
      if (kind === "cafe") return { error: "This café has linked offers or reservations. Keep it unpublished to preserve those records." };
      if (kind === "offer") return { error: "This offer has claimed passes. Keep it unpublished to preserve those passes." };
      return { error: "This listing has linked records. Keep it unpublished to preserve them." };
    }
    if (error) throw error;
    if (!data) return { error: `This ${label} changed or was removed. Reload the list before trying again.` };
  } catch (error) {
    return fail(error);
  }
  invalidatePublicContent();
  if (kind === "cafe") invalidateBrowseLocations();
  revalidatePath("/", "layout");
  if (intent === "delete") redirect(contentListPath(kind, form, true));
  return { message: `${label[0].toUpperCase()}${label.slice(1)} ${intent === "publish" ? "published" : "unpublished"}.` };
}

export async function reorderContent(form: FormData): Promise<FormResult> {
  await requireAdmin();
  const kind = contentKinds.find(item => item === form.get("kind"));
  const positions = form.getAll("position");
  const previous: string[] = [];
  const order: string[] = [];
  for (const value of positions) {
    const [before, after, extra] = typeof value === "string" ? value.split(":") : [];
    if (!before || !after || extra !== undefined || !uuidPattern.test(before) || !uuidPattern.test(after)) {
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
    const client = await postgresPool().connect();
    try {
      await client.query("BEGIN");
      await client.query("SET LOCAL lock_timeout = '3s'");
      // Hold the list steady while comparing the editor's order and writing the new ranks.
      await client.query("LOCK TABLE public.aftr_content IN SHARE ROW EXCLUSIVE MODE");
      const { rows } = await client.query<{ id: string }>(
        "SELECT id FROM public.aftr_content WHERE kind = $1 ORDER BY sort_order, title, id", [kind],
      );
      if (rows.length !== previous.length || rows.some(({ id }, index) => id !== previous[index])) {
        await client.query("ROLLBACK");
        revalidatePath("/admin");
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
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
    invalidatePublicContent();
    revalidatePath("/", "layout");
    return { message: "Content order saved." };
  } catch (error) {
    return fail(error);
  }
}

export async function updateEnquiry(form: FormData): Promise<FormResult> {
  await requireAdmin();
  const id = textField(form, "id");
  const status = textField(form, "status");
  const previous = textField(form, "previous");
  if (!uuidPattern.test(id) || !Object.hasOwn(enquiryStatuses, status) || (previous && !Object.hasOwn(enquiryStatuses, previous))) {
    return { error: "Choose a valid status." };
  }
  try {
    const update = aftrDb().from("aftr_enquiries").update({ status }).eq("id", id).neq("kind", "Newsletter");
    if (previous) update.eq("status", previous);
    const { data, error } = await update.select("id").maybeSingle();
    if (error) throw error;
    revalidatePath("/admin");
    return data ? { message: "Enquiry status updated." } : { error: "The enquiry changed. Review its current status and try again." };
  } catch (error) {
    return fail(error);
  }
}

export async function redeemOffer(form: FormData): Promise<FormResult> {
  await requireAdmin();
  const id = textField(form, "code").replace(/^AFTR-OFFER:/i, "").toLowerCase();
  if (!uuidPattern.test(id)) return { error: "Enter the complete offer pass code." };
  try {
    const { data, error } = await aftrDb().from("aftr_offer_claims").update({ redeemed_at: new Date().toISOString() }).eq("id", id)
      .is("redeemed_at", null).select("offer_title,cafe_title").maybeSingle();
    if (error) throw error;
    if (!data) return { error: "This pass was already redeemed or could not be found." };
    revalidatePath("/admin");
    return { message: `Redeemed ${data.offer_title} at ${data.cafe_title}.` };
  } catch (error) {
    return fail(error);
  }
}

