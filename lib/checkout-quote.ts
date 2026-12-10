import { aftrDb } from "./aftr-db";
import { publicUrl, lines, uuidPattern } from "./aftr-model";
import { isUpcoming } from "./aftr-public";
import { priceTickets, requestedTickets } from "./aftr-orders";
import { checkoutTotals, normalizeCouponCode, validCouponValue, type CheckoutCoupon } from "./checkout-values";

export type CheckoutQuote = NonNullable<Awaited<ReturnType<typeof quoteCheckout>>["quote"]>;

export async function quoteCheckout(input: { eventId?: unknown; tickets?: unknown; coupon?: unknown }) {
  const { eventId } = input;
  const selection = requestedTickets(input.tickets);
  if (!selection || typeof eventId !== "string" || !uuidPattern.test(eventId)) {
    return { error: "Select valid tickets.", status: 400 };
  }
  const db = aftrDb();
  const { data: event, error } = await db.from("events").select("id,name,date,time,venue,image_urls,publication_status,is_active,starts_on,created_at,has_gst,gst_percent,has_platform_fee,platform_fee,has_payment_charge,payment_charges")
    .eq("id", eventId).maybeSingle();
  if (error) throw error;
  if (!event || event.publication_status === "draft" || !isUpcoming(event)) return { error: "Ticket sales have closed for this event.", status: 409 };

  const { tickets, error: availabilityError } = await priceTickets(eventId, selection);
  if (!tickets) return { error: availabilityError, status: 409 };

  let coupon: CheckoutCoupon | null = null;
  const code = typeof input.coupon === "string" ? normalizeCouponCode(input.coupon) : "";
  if (code) {
    if (code.length > 150) return { error: "Enter a valid coupon code.", status: 400 };
    const { data, error: lookupError } = await db.from("coupons").select("name,offer_type,off_value").eq("event_id", eventId)
      .eq("code_key", code).eq("is_active", true).maybeSingle<CheckoutCoupon>();
    if (lookupError) throw lookupError;
    if (!data || !validCouponValue(data.offer_type, Number(data.off_value))) return { error: "This code isn’t available for this event.", status: 400 };
    coupon = { ...data, off_value: Number(data.off_value) };
  }

  const totals = checkoutTotals(tickets, event, coupon);
  if (!Number.isSafeInteger(totals.total) || totals.total < 0) return { error: "The total couldn’t be calculated.", status: 400 };
  if (coupon && totals.total > 0 && totals.total < 100) return { error: "This code leaves less than ₹1 to pay. Remove it or use another code.", status: 400 };
  return { quote: {
    event: { id: event.id as string, name: event.name as string, date: event.date as string | null,
      time: event.time as string | null, venue: event.venue as string | null, image: publicUrl(lines(event.image_urls)[0]) || "/aftr/city-nights.jpg" },
    tickets, coupon, totals,
  } };
}
