import { getCustomerSession } from "../auth/customer-session.service";
import { postgresPool } from "../database/database";
import { uuidPattern } from "@/shared/aftr-model";
import { checkoutAttendee, normalizeCouponCode, type CartDraft, type CartEntry, type CartResult } from "@/shared/checkout-values";
import { withCheckoutEvent } from "./checkout-orders.repository";
import { requestedTickets } from "./order-signature.service";
import { pageOf } from "../common/http/query-params";

export async function readCheckoutCart(params: URLSearchParams): Promise<CartResult> {
  const { customer, unavailable } = await getCustomerSession();
  if (!customer) return { items: [], unavailable };
  const eventId = params.get("eventId");
  if (eventId && !uuidPattern.test(eventId)) return { items: [], unavailable: false };
  const offset = eventId ? 0 : (pageOf(params) - 1) * 24;

  try {
    const { rows } = await postgresPool().query<{ entry: CartEntry }>(`
      SELECT c.draft || jsonb_build_object('name', e.name, 'date', e.date, 'venue', e.venue, 'status',
        CASE WHEN o.review_at IS NOT NULL THEN 'payment_review'
             WHEN o.provider_order_id LIKE 'order\\_%' AND o.hold_until > now() THEN 'payment_started'
             ELSE 'saved' END) AS entry
      FROM public.aftr_checkout_cart c
      JOIN public.events e ON e.id = c.event_id
      LEFT JOIN public.aftr_checkout_orders o ON o.customer_id = c.customer_id AND o.event_id = c.event_id AND o.attempt = c.attempt
      WHERE c.customer_id = $1 AND ($2::uuid IS NULL OR c.event_id = $2) AND o.booking_id IS NULL
        AND (e.publication_status IS DISTINCT FROM 'draft' OR o.review_at IS NOT NULL)
      ORDER BY c.updated_at DESC, c.event_id LIMIT 25 OFFSET $3
    `, [customer.id, eventId, offset]);
    return { items: rows.map(row => row.entry), unavailable: false };
  } catch {
    return { items: [], unavailable: true };
  }
}

export async function changeCheckoutCart(request: Request) {
  const { customer, unavailable } = await getCustomerSession();
  if (unavailable) return Response.json({ error: "Saved bookings are temporarily unavailable." }, { status: 503 });
  if (!customer) return Response.json({ error: "Sign in to save a booking." }, { status: 401 });
  const input = await request.json().catch(() => null);
  const { eventId, attempt, action } = input ?? {};
  if (typeof eventId !== "string" || !uuidPattern.test(eventId) || typeof attempt !== "string" || !uuidPattern.test(attempt)) {
    return Response.json({ error: "The saved booking selection is invalid." }, { status: 400 });
  }

  const tickets = action === "save" ? requestedTickets(input.tickets) : null;
  if (action !== "remove" && (action !== "save" || !tickets)) {
    return Response.json({ error: "Select valid tickets." }, { status: 400 });
  }
  const attendee = checkoutAttendee(input.attendee?.name, input.attendee?.phone) ?? undefined;
  const coupon = typeof input.coupon === "string" && input.coupon.length <= 150 ? normalizeCouponCode(input.coupon) : undefined;
  const draft: CartDraft | null = tickets && { eventId, attempt, tickets: tickets.map(({ id, quantity }) => ({ id, quantity })), attendee, coupon };

  try {
    return await withCheckoutEvent(eventId, async client => {
      const { rows: [order] } = await client.query<{ attempt: string; booking_id: string | null; locked: boolean }>(`
        SELECT attempt, booking_id, (review_at IS NOT NULL OR hold_until > clock_timestamp()) AS locked
        FROM public.aftr_checkout_orders
        WHERE customer_id = $1 AND event_id = $2 AND (attempt = $3 OR
          (booking_id IS NULL AND provider_order_id LIKE 'order\\_%' AND (review_at IS NOT NULL OR hold_until > clock_timestamp())))
        ORDER BY (booking_id IS NULL AND (review_at IS NOT NULL OR hold_until > clock_timestamp())) DESC LIMIT 1
      `, [customer.id, eventId, attempt]);
      if (order?.booking_id) return Response.json({ bookingId: order.booking_id });
      if (order?.locked && (action === "remove" || order.attempt !== attempt)) {
        return Response.json({ error: "A payment is already in progress. Open the saved booking in My Passes.", activePayment: true }, { status: 409 });
      }
      if (order?.locked) return Response.json({ saved: true });

      if (draft) {
        const { rowCount } = await client.query(`SELECT id FROM public.events WHERE id = $1 AND is_active IS TRUE
          AND publication_status IS DISTINCT FROM 'draft' AND publication_status IS DISTINCT FROM 'archived'`, [eventId]);
        if (!rowCount) return Response.json({ error: "This event can no longer be booked." }, { status: 409 });
        await client.query(`
        INSERT INTO public.aftr_checkout_cart (customer_id, event_id, attempt, draft)
        VALUES ($1, $2, $3, $4)
        ON CONFLICT (customer_id, event_id) DO UPDATE SET attempt = EXCLUDED.attempt, draft = EXCLUDED.draft, updated_at = now()
        `, [customer.id, eventId, attempt, draft]);
      } else await client.query("DELETE FROM public.aftr_checkout_cart WHERE customer_id = $1 AND event_id = $2 AND attempt = $3", [customer.id, eventId, attempt]);
      return Response.json({ saved: Boolean(draft) });
    });
  } catch {
    return Response.json({ error: "We couldn’t update your saved bookings. Try again." }, { status: 503 });
  }
}
