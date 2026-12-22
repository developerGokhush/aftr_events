import { redirect, revalidatePath } from "../common/http/request-context";
import { requireAdmin } from "../auth/organizer-session.service";
import { aftrDb } from "../database/database";
import { categories, lines, publicUrl, textField, uuidPattern } from "@/shared/aftr-model";
import type { FormResult } from "@/shared/aftr-forms";
import { invalidatePublicEvents } from "./public-events.service";
import { invalidateBrowseLocations } from "../content/browse-locations.service";
import { withCheckoutEvent } from "../bookings/checkout-orders.repository";

const failed: FormResult = { error: "We couldn’t save the change. Check the database setup and try again." };

function fail(error: unknown) {
  console.error("AFTR organizer update:", error);
  return failed;
}

function numeric(value: string, max: number, integer = false) {
  if (!value) return null;
  const number = Number(value);
  if (!Number.isFinite(number) || number < 0 || number > max || (integer && !Number.isInteger(number))) throw new Error("Check the numeric values.");
  return number;
}

function publicationError(hasSchedule: boolean, listedPrices: number[]) {
  if (!hasSchedule) return "Published events need a date, time and venue.";
  if (!listedPrices.length) return "Add at least one listed ticket tier before publishing.";
  if (listedPrices.some(price => price < 1)) return "Listed tickets need a price of at least ₹1 for online payment.";
}

function refreshEvent(id: string) {
  invalidatePublicEvents();
  invalidateBrowseLocations();
  for (const path of ["/", "/events", `/events/${id}`, "/admin", `/admin/events/${id}`]) revalidatePath(path);
}

export async function saveEvent(form: FormData): Promise<FormResult> {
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
      const error = publicationError(Boolean((startsOn || dateLabel) && venue && time), tiers.filter(tier => tier.is_listed).map(tier => tier.price));
      if (error) return { error };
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
    if (result.error && ["42883", "42703"].includes(result.error.code)) {
      console.error("AFTR event save database setup:", result.error.code, result.error.message);
      return { error: "The PostgreSQL event editor migration is missing. Apply aftr-event-editor.sql, then try saving again." };
    }
    if (result.error || !result.data) throw result.error;
    id = result.data;
  } catch (error) {
    return fail(error);
  }
  refreshEvent(id);
  redirect(`/admin/events/${id}?saved=1`);
}

export async function manageEventListing(form: FormData): Promise<FormResult> {
  await requireAdmin();
  const id = textField(form, "id");
  const action = textField(form, "intent");
  const edited = textField(form, "edited_at") || null;
  if (!uuidPattern.test(id) || !["publish", "archive", "delete"].includes(action) || (edited && !Number.isFinite(Date.parse(edited)))) {
    return { error: "Choose a valid event action." };
  }

  let result: FormResult;
  try {
    result = await withCheckoutEvent(id, async client => {
      const { rows: [event] } = await client.query<{ status: string; has_schedule: boolean }>(`
        SELECT coalesce(publication_status, CASE WHEN is_active THEN 'published' ELSE 'archived' END) AS status,
               (starts_on IS NOT NULL OR nullif(btrim(date), '') IS NOT NULL)
                 AND nullif(btrim(venue), '') IS NOT NULL AND nullif(btrim(time), '') IS NOT NULL AS has_schedule
        FROM public.events WHERE id = $1 AND edited_at IS NOT DISTINCT FROM $2::timestamptz FOR UPDATE
      `, [id, edited]);
      if (!event) return { error: "This event changed or was removed. Reload the editor before trying again." };

      if (action === "delete") {
        if (event.status === "published") return { error: "Archive the event before deleting it." };
        const { rowCount } = await client.query(`
          DELETE FROM public.events WHERE id = $1
            AND NOT EXISTS (SELECT 1 FROM public.aftr_checkout_orders WHERE event_id = $1)
            AND NOT EXISTS (SELECT 1 FROM public.aftr_checkout_cart WHERE event_id = $1)
        `, [id]);
        return rowCount ? { message: "Event deleted." } : { error: "This event has checkout history. Keep it archived to preserve those records." };
      }

      const publish = action === "publish";
      if (publish) {
        const { rows } = await client.query<{ price: string }>("SELECT price FROM public.ticket_types WHERE event_id = $1 AND is_listed", [id]);
        const error = publicationError(event.has_schedule, rows.map(tier => Number(tier.price)));
        if (error) return { error };
      }
      await client.query("UPDATE public.events SET publication_status = $2, is_active = $3, edited_at = clock_timestamp() WHERE id = $1",
        [id, publish ? "published" : "archived", publish]);
      return { message: publish ? "Event published." : "Event archived." };
    });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "23503") return { error: "This event has linked records. Keep it archived to preserve them." };
    return fail(error);
  }
  if (result.error) return result;
  refreshEvent(id);
  if (action === "delete") redirect("/admin?tab=events&notice=deleted");
  return result;
}

