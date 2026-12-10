"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { endAdminSession, requireAdmin, startAdminSession } from "@/lib/admin-auth";
import { aftrDb } from "@/lib/aftr-db";
import { categories, contentKinds, defaultSite, lines, publicUrl, textField, uuidPattern } from "@/lib/aftr-model";
import type { FormResult } from "@/app/aftr-actions";

const saved: FormResult = { message: "Saved." };
const failed: FormResult = { error: "We couldn’t save the change. Check the database setup and try again." };

function fail(error: unknown) {
  console.error("AFTR organizer update:", error);
  return failed;
}

export async function signIn(_: FormResult, form: FormData): Promise<FormResult> {
  const password = form.get("password");
  if (typeof password !== "string" || !await startAdminSession(password)) return { error: "The organizer password is incorrect." };
  redirect("/admin");
}

export async function signOut() {
  await endAdminSession();
  redirect("/admin");
}

function numeric(value: string, max: number, integer = false) {
  if (!value) return null;
  const number = Number(value);
  if (!Number.isFinite(number) || number < 0 || number > max || (integer && !Number.isInteger(number))) throw new Error("Check the numeric values.");
  return number;
}

export async function saveEvent(_: FormResult, form: FormData): Promise<FormResult> {
  await requireAdmin();
  const read = (key: string, max?: number) => textField(form, key, max);
  const eventId = read("id");
  const status = read("status");
  const name = read("name", 150);
  const startsOn = read("starts_on");
  const dateLabel = read("date", 100);
  const venue = read("venue", 200);
  const time = read("time", 100);
  if (!name || !["draft", "published", "archived"].includes(status) || (eventId && !uuidPattern.test(eventId))) return { error: "Enter an event title and choose its status." };
  if (startsOn && (!/^\d{4}-\d{2}-\d{2}$/.test(startsOn) || !Number.isFinite(Date.parse(startsOn)))) return { error: "Enter a valid calendar date." };
  if (status === "published" && (!(startsOn || dateLabel) || !venue || !time)) return { error: "Published events need a date, time and venue." };
  const location = publicUrl(read("location", 1500));
  const profile = publicUrl(read("host_user", 1500));
  const images = lines(read("image_urls", 8000)).map(publicUrl);
  if ((read("location") && !location) || (read("host_user") && !profile) || images.some(image => !image)) return { error: "Enter valid links for the map, host profile and photos." };

  let fields;
  let tiers;
  try {
    const count = numeric(read("tier_count"), 100, true) ?? 0;
    tiers = Array.from({ length: count }, (_, index) => {
      const id = read(`tier_id_${index}`);
      const title = read(`tier_name_${index}`, 120);
      const price = numeric(read(`tier_price_${index}`), 9999999);
      const limit = numeric(read(`tier_limit_${index}`), 2147483647, true);
      const value = numeric(read(`tier_value_${index}`), 1000, true) ?? 1;
      const isListed = form.has(`tier_listed_${index}`);
      if (!id && !title && price == null) return null;
      if (!title || price == null || value < 1 || (id && !uuidPattern.test(id))) throw new Error("Every ticket needs a name, price and positive admits-per-pass value.");
      return { id, name: title, price, ticket_limit: limit, ticket_value: value, description: read(`tier_description_${index}`, 1000), is_listed: isListed };
    }).filter(tier => tier !== null);
    if (status === "published") {
      if (!tiers.some(tier => tier.is_listed)) throw new Error("Add at least one listed ticket tier before publishing.");
      if (tiers.some(tier => tier.is_listed && tier.price < 1)) throw new Error("Listed tickets need a price of at least ₹1 for online payment.");
    }
    const formattedDate = startsOn ? new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", weekday: "long", timeZone: "UTC" }).format(new Date(startsOn)) : "";
    fields = {
      name, description: read("description", 7000), venue, starts_on: startsOn || null, date: dateLabel || formattedDate, time, location,
      expectations: lines(read("expectations", 6000)), image_urls: images, terms_conditions: lines(read("terms_conditions", 8000)),
      event_host: read("event_host", 120), host_user: profile,
      contact_host: { email: read("host_email", 254), phone: read("host_phone", 60) },
      is_active: status === "published", publication_status: status, is_featured: form.has("is_featured"),
      category: categories.find(item => item === read("category")) ?? null, locality: read("locality", 120),
      selling_limit: numeric(read("selling_limit"), 2147483647, true),
      has_gst: form.has("has_gst"), has_platform_fee: form.has("has_platform_fee"), has_payment_charge: form.has("has_payment_charge"),
      gst_percent: numeric(read("gst_percent"), 100), platform_fee: numeric(read("platform_fee"), 9999999),
      payment_charges: numeric(read("payment_charges"), 9999999),
    };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Check the event fields." };
  }

  let id: string;
  try {
    const result = await aftrDb().rpc("aftr_save_event", {
      event_id: eventId || null,
      event_fields: fields,
      tiers,
      expected_edit: read("edited_at") || null,
    });
    if (result.error?.code === "PT409" || result.error?.code === "40001") return { error: result.error.message };
    if (result.error?.code === "PGRST202" || result.error?.code === "42703") {
      console.error("AFTR event save database setup:", result.error.code, result.error.message);
      return { error: "Supabase is missing the event editor migration. Apply aftr-event-editor.sql, then try saving again." };
    }
    if (result.error || !result.data) throw result.error;
    id = result.data;
  } catch (error) {
    return fail(error);
  }
  revalidatePath("/");
  revalidatePath("/events");
  revalidatePath(`/events/${id}`);
  revalidatePath("/admin");
  redirect(`/admin/events/${id}?saved=1`);
}

export async function saveSite(_: FormResult, form: FormData): Promise<FormResult> {
  await requireAdmin();
  const content = Object.fromEntries(Object.keys(defaultSite).map(key => [key, textField(form, key, key === "about" ? 3000 : 500)]));
  if (!content.heroFirst || !content.heroAccent || !content.heroDescription || !content.about ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(content.contactEmail) || !publicUrl(content.instagram)) return { error: "Complete the site copy, contact email and Instagram link." };
  try {
    const { error } = await aftrDb().from("aftr_site_settings").upsert({ id: true, content });
    if (error) throw error;
    revalidatePath("/", "layout");
    return saved;
  } catch (error) {
    return fail(error);
  }
}

export async function saveContent(_: FormResult, form: FormData): Promise<FormResult> {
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
    const { error } = id ? await db.from("aftr_content").update(values).eq("id", id).eq("kind", kind) : await db.from("aftr_content").insert(values);
    if (error?.code === "23505") return { error: "Another item of this type already uses that slug." };
    if (error) throw error;
    revalidatePath("/", "layout");
  } catch (error) {
    return fail(error);
  }
  redirect(`/admin?tab=content&kind=${kind}`);
}

export async function updateEnquiry(_: FormResult, form: FormData): Promise<FormResult> {
  await requireAdmin();
  const id = textField(form, "id");
  const status = textField(form, "status");
  if (!uuidPattern.test(id) || !["new", "in_progress", "closed"].includes(status)) return { error: "Choose a valid status." };
  try {
    const { error } = await aftrDb().from("aftr_enquiries").update({ status }).eq("id", id);
    if (error) throw error;
    revalidatePath("/admin");
    return saved;
  } catch (error) {
    return fail(error);
  }
}

export async function redeemOffer(_: FormResult, form: FormData): Promise<FormResult> {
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
