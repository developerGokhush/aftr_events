import { createHash, randomUUID } from "node:crypto";
import type { PoolClient } from "pg";
import { postgresPool } from "../database/database";
import { priceTickets, type OrderSnapshot } from "./order-signature.service";
import type { CartDraft, OrderTicket } from "@/shared/checkout-values";
import { isUpcoming, type EventRecord } from "@/shared/aftr-public-model";

type Snapshot = Omit<OrderSnapshot, "orderId" | "expiresAt" | "attendee" | "amount"> & {
  attendee: NonNullable<OrderSnapshot["attendee"]>;
  amount: number;
};
type CheckoutOrder = { id: string; event_id: string; snapshot: Snapshot; provider_order_id: string | null;
  booking_id: string | null; pay_until: Date; hold_until: Date };
type BookingFields = { event_id: string; payment_id: string; user_name: string; user_email: string;
  user_phone: string; tickets: OrderTicket[]; coupon_code: string | null };

export async function withCheckoutEvent<T>(eventId: string, run: (client: PoolClient) => Promise<T>) {
  const client = await postgresPool().connect();
  let releaseError: Error | undefined;
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(hashtextextended($1, 536))", [eventId]);
    const result = await run(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    try { await client.query("ROLLBACK"); }
    catch { releaseError = new Error("Checkout transaction rollback failed."); }
    throw error;
  } finally { client.release(releaseError); }
}

export function reserveCheckout(customerId: string, attempt: string, snapshot: Snapshot) {
  return withCheckoutEvent(snapshot.eventId, async client => {
    const { rows: [existing] } = await client.query<CheckoutOrder & { same_cart: boolean; payable: boolean; reserved: boolean; review_at: Date | null }>(`
      SELECT *, snapshot = $4::jsonb AS same_cart, pay_until > clock_timestamp() AS payable, hold_until > clock_timestamp() AS reserved
      FROM public.aftr_checkout_orders WHERE customer_id = $1 AND event_id = $2 AND attempt = $3
    `, [customerId, snapshot.eventId, attempt, snapshot]);
    if (existing) {
      if (existing.booking_id) return { bookingId: existing.booking_id };
      if (existing.review_at) return { error: "Your payment needs review. Contact AFTR before paying again." };
      if (!existing.payable && existing.reserved && existing.provider_order_id?.startsWith("order_")) {
        return { error: "We’re waiting for the payment window to settle. Check My Passes again in a few minutes." };
      }
      if (!existing.payable) return { error: "This payment session expired. Try again to reserve tickets.", expired: true };
      if (!existing.same_cart) return { error: "A payment session is already open for this selection. Use the original details or wait for it to expire." };
      if (!existing.provider_order_id) return { error: "Your payment order is being prepared. Try again shortly." };
      return { order: existing };
    }

    const { rows: [event] } = await client.query<{ listing: EventRecord }>(`
      SELECT jsonb_build_object('id', id, 'name', name, 'starts_on', starts_on, 'date', date,
        'created_at', created_at, 'publication_status', publication_status, 'is_active', is_active) AS listing
      FROM public.events WHERE id = $1 FOR SHARE
    `, [snapshot.eventId]);
    if (!event || event.listing.publication_status === "draft" || !isUpcoming(event.listing)) {
      return { error: "Ticket sales have closed for this event." };
    }

    const { rowCount: openPayments } = await client.query(`SELECT 1 FROM public.aftr_checkout_orders
      WHERE customer_id = $1 AND event_id = $2 AND booking_id IS NULL
        AND (review_at IS NOT NULL OR hold_until > clock_timestamp()) LIMIT 1`, [customerId, snapshot.eventId]);
    if (openPayments) return { error: "You have a booking in progress for this event. Open it from My Passes." };

    const priced = await priceTickets(snapshot.eventId, snapshot.tickets, client);
    if (!priced.tickets) return { error: priced.error };
    if (priced.tickets.some((ticket, index) => ticket.price !== snapshot.tickets[index].price ||
      ticket.ticket_value !== snapshot.tickets[index].ticket_value)) return { error: "Ticket details changed. Refresh checkout to review them." };

    const id = randomUUID();
    const freeId = snapshot.amount === 0 ? `free_${createHash("sha256").update(id).digest("hex")}` : null;
    const { rows: [order] } = await client.query<CheckoutOrder>(`
      INSERT INTO public.aftr_checkout_orders (id, event_id, customer_id, attempt, snapshot, pay_until, hold_until, provider_order_id, event_terms_accepted_at)
      VALUES ($1, $2, $3, $4, $5, clock_timestamp() + interval '8 minutes', clock_timestamp() + interval '12 minutes', $6,
        CASE WHEN $5::jsonb ? 'eventTerms' THEN clock_timestamp() END)
      RETURNING *
    `, [id, snapshot.eventId, customerId, attempt, snapshot, freeId]);
    const draft: CartDraft = { eventId: snapshot.eventId, attempt, tickets: snapshot.tickets.map(({ id, quantity }) => ({ id, quantity })),
      attendee: { name: snapshot.attendee.name, phone: snapshot.attendee.phone }, coupon: snapshot.couponCode ?? undefined };
    await client.query(`INSERT INTO public.aftr_checkout_cart (customer_id, event_id, attempt, draft)
      VALUES ($1, $2, $3, $4) ON CONFLICT (customer_id, event_id) DO UPDATE
      SET attempt = EXCLUDED.attempt, draft = EXCLUDED.draft, updated_at = now()`, [customerId, snapshot.eventId, attempt, draft]);
    return { order };
  });
}

export async function attachProviderOrder(id: string, providerOrderId: string) {
  await postgresPool().query("UPDATE public.aftr_checkout_orders SET provider_order_id = $2 WHERE id = $1", [id, providerOrderId]);
}

export async function abandonUnopenedCheckout(id: string) {
  await postgresPool().query("DELETE FROM public.aftr_checkout_orders WHERE id = $1 AND provider_order_id IS NULL", [id]);
}

export async function checkoutByProviderOrder(orderId: string) {
  const { rows: [order] } = await postgresPool().query<CheckoutOrder>(
    "SELECT * FROM public.aftr_checkout_orders WHERE provider_order_id = $1", [orderId],
  );
  return order;
}

export async function flagPaymentForReview(orderId: string, paymentId: string) {
  await postgresPool().query(`
    UPDATE public.aftr_checkout_orders
    SET review_payment_id = $2, review_at = coalesce(review_at, now())
    WHERE provider_order_id = $1 AND booking_id IS NULL
  `, [orderId, paymentId]);
}

export function recordCheckoutBooking(fields: BookingFields, orderId?: string) {
  return withCheckoutEvent(fields.event_id, async client => {
    const { rows: [existing] } = await client.query<{ id: string; belongs: boolean }>(`
      SELECT id, event_id = $2 AND lower(btrim(user_email)) = lower($3) AS belongs
      FROM public.bookings WHERE payment_id = $1 LIMIT 1
    `, [fields.payment_id, fields.event_id, fields.user_email]);
    if (existing) return existing.belongs || !orderId ? { id: existing.id, inserted: false } : { error: "This payment reference could not be matched to your booking." };

    const order = orderId ? (await client.query<{ booking_id: string | null; reserved: boolean }>(`
      SELECT booking_id, hold_until > clock_timestamp() AS reserved
      FROM public.aftr_checkout_orders WHERE provider_order_id = $1 AND event_id = $2
    `, [orderId, fields.event_id])).rows[0] : undefined;
    if (order?.booking_id) return { id: order.booking_id, inserted: false };
    if (!order?.reserved) {
      const priced = await priceTickets(fields.event_id, fields.tickets, client);
      if (!priced.tickets || priced.tickets.some((ticket, index) => ticket.ticket_value !== fields.tickets[index].ticket_value)) {
        if (orderId && order && !orderId.startsWith("free_")) {
          await client.query(`UPDATE public.aftr_checkout_orders SET review_payment_id = $2, review_at = coalesce(review_at, now())
            WHERE provider_order_id = $1`, [orderId, fields.payment_id]);
          return { error: "Your payment was received after the reservation expired. Contact AFTR with your payment reference for help.", review: true };
        }
        return { error: priced.error || "Ticket details changed. Reload the booking form." };
      }
      if (!orderId) fields = { ...fields, tickets: priced.tickets };
    }

    const { rows: [booking] } = await client.query<{ id: string; inserted: boolean }>(
      "SELECT id, inserted FROM public.aftr_record_booking($1::jsonb)", [fields],
    );
    if (!booking) throw new Error("Booking could not be recorded.");
    if (orderId && !booking.inserted) {
      const { rowCount } = await client.query(`SELECT id FROM public.bookings
        WHERE id = $1 AND event_id = $2 AND lower(btrim(user_email)) = lower($3)`, [booking.id, fields.event_id, fields.user_email]);
      if (!rowCount) return { error: "This payment reference could not be matched to your booking." };
    }
    if (order) await client.query(`
      WITH confirmed AS (
        UPDATE public.aftr_checkout_orders SET booking_id = $2 WHERE provider_order_id = $1
        RETURNING customer_id, event_id, attempt
      )
      DELETE FROM public.aftr_checkout_cart cart USING confirmed
      WHERE cart.customer_id = confirmed.customer_id AND cart.event_id = confirmed.event_id AND cart.attempt = confirmed.attempt
    `, [orderId, booking.id]);
    return booking;
  });
}
