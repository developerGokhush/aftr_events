import { Injectable } from "@nestjs/common";
import { bookedUnits, loadCollectedTotal, loadEventRows, summarizeEventBookings } from "./booking-totals.service";
import { aftrDb, postgresPool } from "../database/database";
import { idOf, pageOf, newestFirst } from "../common/http/query-params";
import type { OrganizerBooking } from "@/shared/contracts/aftr-api";

type MetricsBooking = { id: string; tickets: unknown; payment_id: string };
type BookingPageRow = OrganizerBooking & { scanned: boolean };

function bookingPage(id: string, page: number) {
  return aftrDb().from("bookings").select("id,created_at,user_name,user_email,user_phone,payment_id,tickets", { count: "exact" })
    .eq("event_id", id).order("created_at", newestFirst).order("id").range((page - 1) * 40, page * 40 - 1);
}

async function bookingMetrics(id: string) {
  const { rows } = await postgresPool().query<{ quantity: unknown; scanned: boolean; entries: number }>(`
    SELECT line->'quantity' AS quantity, scans.id IS NOT NULL AS scanned, count(*)::integer AS entries
    FROM bookings b
    LEFT JOIN scanned_tickets scans ON scans.booking_id = b.id AND scans.event_id = b.event_id
    CROSS JOIN LATERAL jsonb_array_elements(
      CASE WHEN jsonb_typeof(b.tickets) = 'array' THEN b.tickets ELSE '[]'::jsonb END
    ) AS line
    WHERE b.event_id = $1
    GROUP BY 1, 2
  `, [id]);
  let sold = 0, scannedTickets = 0;
  for (const row of rows) {
    const quantity = bookedUnits(row.quantity) * row.entries;
    sold += quantity;
    if (row.scanned) scannedTickets += quantity;
  }
  return { sold, scannedTickets };
}

async function bookingsAndScans(id: string, page: number) {
  try {
    const { rows } = await postgresPool().query<{ data: BookingPageRow[]; count: number }>(`
      WITH page AS (
        SELECT id, created_at, user_name, user_email, user_phone, payment_id, tickets
        FROM bookings WHERE event_id = $1 ORDER BY created_at DESC, id LIMIT 40 OFFSET $2
      )
      SELECT (SELECT count(*)::integer FROM bookings WHERE event_id = $1) AS count,
        coalesce(jsonb_agg(to_jsonb(page) || jsonb_build_object('scanned', scans.id IS NOT NULL)
          ORDER BY page.created_at DESC NULLS FIRST, page.id), '[]') AS data
      FROM page LEFT JOIN scanned_tickets scans ON scans.booking_id = page.id AND scans.event_id = $1
    `, [id, (page - 1) * 40]);
    const { data: rowsOnPage, count } = rows[0];
    const scanned: string[] = [];
    const data = rowsOnPage.map(({ scanned: checkedIn, ...booking }) => {
      if (checkedIn) scanned.push(booking.id);
      return booking;
    });
    return {
      data, count, error: null, scanned,
    };
  } catch {
    return { ...(await bookingPage(id, page)), scanned: null };
  }
}

async function eventBookings(id: string) {
  return loadEventRows<MetricsBooking>((after, limit) => {
    const query = aftrDb().from("bookings").select("id,tickets,payment_id").eq("event_id", id).order("id").limit(limit);
    return after ? query.gt("id", after) : query;
  });
}

async function paymentReview(eventId: string) {
  const { rows } = await postgresPool().query<{
    orderId: string; paymentId: string; email: string; amount: number; reviewedAt: string;
  }>(`
    SELECT provider_order_id AS "orderId", review_payment_id AS "paymentId", snapshot #>> '{attendee,email}' AS email,
      (snapshot->>'amount')::integer AS amount, review_at::text AS "reviewedAt"
    FROM public.aftr_checkout_orders
    WHERE event_id = $1 AND booking_id IS NULL AND review_at IS NOT NULL
    ORDER BY review_at DESC LIMIT 40
  `, [eventId]);
  return rows;
}

@Injectable()
export class BookingsService {
  async listOrganizerBookings(params: URLSearchParams) {
    const page = pageOf(params);
    const db = aftrDb();
    const { data: events, error: eventsError } = await db.from("events").select("id,name").order("created_at", newestFirst);
    const eventId = events?.find(event => event.id === params.get("event"))?.id ?? events?.[0]?.id;
    const [list, metrics, review] = eventId ? await Promise.all([
      bookingsAndScans(eventId, page),
      bookingMetrics(eventId).catch(async () => {
        const bookings = await eventBookings(eventId);
        if (!bookings) return null;
        const totals = summarizeEventBookings(bookings, null);
        return { sold: totals.sold, scannedTickets: null };
      }),
      paymentReview(eventId).catch(() => null),
    ]) : [null, null, undefined];
    return { events, eventsError: Boolean(eventsError), eventId, bookings: list?.data ?? [], listError: Boolean(list?.error),
      scanned: list?.scanned ?? null, total: list?.count,
      failed: Boolean(eventsError || (eventId && (list?.error || list?.scanned === null || metrics?.scannedTickets == null))),
      metrics, paymentReview: review };
  }

  async getAmountCollected(params: URLSearchParams) {
    const eventId = idOf(params);
    const [bookings, verified] = await Promise.all([eventBookings(eventId), postgresPool().query<{ payment_id: string; amount: string }>(`
      SELECT b.payment_id, o.snapshot->>'amount' AS amount
      FROM public.aftr_checkout_orders o JOIN public.bookings b ON b.id = o.booking_id
      WHERE o.event_id = $1 AND b.event_id = $1
    `, [eventId]).then(result => new Map(result.rows.map(row => [row.payment_id, Number(row.amount)]))).catch(() => new Map<string, number>())]);
    return bookings ? loadCollectedTotal(summarizeEventBookings(bookings, null).payments, verified) : null;
  }
}
