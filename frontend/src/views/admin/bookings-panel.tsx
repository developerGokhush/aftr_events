import Link from "next/link";
import Form from "next/form";
import { Suspense } from "react";
import { ArrowUpRight, ChevronDown, IndianRupee, Receipt, ScanLine, Ticket } from "lucide-react";
import { AdminError, AdminHeading, AdminMetric, AdminStatus } from "@/components/admin/admin-shell";
import { EmptyState } from "@/components/ui/states";
import { backendRead } from "@/utils/api";
import { AdminPagination, adminPageNumber, type AdminParams } from "./admin-pagination";
import { Skeleton } from "@/components/ui/skeleton";
import { RetryButton } from "@/components/ui/retry-button";
import { money } from "@/shared/aftr-model";
import { AnimatedNumber } from "@/components/motion/animated-number";

const formatter = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });

async function CollectedMetric({ eventId }: { eventId: string }) {
  const total = await backendRead("organizer-collected", { id: eventId }).catch(() => null);
  const estimated = total?.estimated ? "Includes estimated payments" : "Before refunds";
  const note = total?.amount == null ? "Payment total unavailable" : total.incomplete ?
    (total.estimated ? "Partial estimate" : "Partial total") : estimated;
  const value = total?.amount == null ? "—" : `${total.estimated ? "≈" : ""}${money(total.amount / 100)}`;
  return <AdminMetric label="Total amount collected" icon={<IndianRupee size={16} aria-hidden="true" />} note={note}
    action={(!total || total.incomplete) && <RetryButton small />}>{value}</AdminMetric>;
}

export async function BookingsPanel({ params }: { params: AdminParams }) {
  const page = adminPageNumber(params.page);
  const result = await backendRead("organizer-bookings", { page, event: params.event }).catch(() => null);
  const heading = <AdminHeading title="Bookings" description="Monitor confirmed bookings and gate check-ins by event.">
    <Link className="af-button af-outline" href="/create_booking">Record booking <ArrowUpRight size={16} /></Link>
  </AdminHeading>;
  if (!result) return <>{heading}<AdminError title="Bookings couldn’t load" /></>;
  const { events, eventsError, eventId, bookings, scanned: scans, metrics, total, failed, listError, paymentReview } = result;
  const scanned = scans ? new Set(scans) : null;
  return <>
    {heading}
    {!!events?.length && <Form action="/admin" scroll={false} className="af-form af-panel af-admin-toolbar" aria-label="Select an event for bookings">
      <input name="tab" type="hidden" value="bookings" /><label>Event<select name="event" defaultValue={eventId}>{events.map(event => <option key={event.id} value={event.id}>{event.name}</option>)}</select></label><button className="af-button af-black">View bookings</button>
    </Form>}
    {failed && <AdminError title="Some booking or scan data couldn’t load" />}
    {!eventId && !eventsError && <EmptyState title="No events to show bookings for" href="/admin/events/new" label="Create event" />}
    {eventId && <>
    <section className="af-metrics af-booking-metrics" aria-label="Selected event totals">
      <AdminMetric label="Bookings" icon={<Receipt size={16} aria-hidden="true" />}>{total == null ? "—" : <AnimatedNumber value={total} />}</AdminMetric>
      <AdminMetric label="Tickets sold" icon={<Ticket size={16} aria-hidden="true" />}>{metrics?.sold == null ? "—" : <AnimatedNumber value={metrics.sold} />}</AdminMetric>
      <AdminMetric label="Scanned tickets" icon={<ScanLine size={16} aria-hidden="true" />} note="Tickets in checked-in bookings">{metrics?.scannedTickets == null ? "—" : <AnimatedNumber value={metrics.scannedTickets} />}</AdminMetric>
      <Suspense key={eventId} fallback={<AdminMetric label="Total amount collected" icon={<IndianRupee size={16} aria-hidden="true" />}>
        <span className="sr-only" role="status">Checking payments</span><Skeleton width={85} height={27} />
      </AdminMetric>}>
        <CollectedMetric eventId={eventId} />
      </Suspense>
    </section>
    {paymentReview === null && <AdminError title="Payments awaiting review couldn’t load" />}
    {!!paymentReview?.length && <section className="af-panel af-admin-records" aria-labelledby="payment-review">
      <div className="af-admin-heading"><h2 id="payment-review">Payments awaiting review</h2></div>
      <p>Check these references in Razorpay before issuing a ticket or refund.</p>
      {paymentReview.map(payment => <div className="af-admin-record-detail" key={payment.orderId}>
        <dl className="af-admin-enquiry-facts">
          <div><dt>Payment reference</dt><dd>{payment.paymentId}</dd></div>
          <div><dt>Order reference</dt><dd>{payment.orderId}</dd></div>
          <div><dt>Booking email</dt><dd>{payment.email}</dd></div>
          <div><dt>Quoted total</dt><dd>{money(payment.amount / 100)}</dd></div>
          <div><dt>Flagged</dt><dd>{formatter.format(new Date(payment.reviewedAt))}</dd></div>
        </dl>
      </div>)}
    </section>}
    {bookings.length ? <section className="af-panel af-admin-records">
      <div className="af-admin-heading"><h2>Confirmed bookings</h2><span className="af-admin-record-meta">{total == null ? "" : `${total} bookings`}</span></div>
      {bookings.map(booking => {
      const tickets = Array.isArray(booking.tickets) ? booking.tickets : [];
      const subtotal = tickets.reduce((sum, ticket) => sum + (Number(ticket.price) || 0) * (Number(ticket.quantity) || 0), 0);
      const checkedIn = scanned?.has(booking.id);
      return <details className="af-admin-record-row" key={booking.id}>
        <summary>
          <span className="af-break"><b>{booking.user_name}</b><span className="af-admin-record-meta">{formatter.format(new Date(booking.created_at))}</span></span>
          <span className="af-admin-summary-meta">{tickets.map(ticket => ticket.name).filter(Boolean).join(", ") || "Booking details"}</span>
          <AdminStatus tone={scanned ? checkedIn ? "positive" : "info" : "neutral"}>{scanned ? checkedIn ? "Checked in" : "Confirmed" : "Scan status unavailable"}</AdminStatus>
          <ChevronDown size={16} aria-hidden="true" />
        </summary>
        <div className="af-disclosure-body"><div className="af-admin-record-detail">
          <dl className="af-admin-enquiry-facts">
            <div><dt>Guest email</dt><dd>{booking.user_email || "—"}</dd></div>
            <div><dt>Phone</dt><dd>{booking.user_phone || "—"}</dd></div>
            <div><dt>Payment reference</dt><dd>{booking.payment_id ?? "—"}</dd></div>
            <div><dt>Ticket subtotal</dt><dd>{money(subtotal)}</dd></div>
          </dl>
          {tickets.length > 0 && <ul>{tickets.map((ticket, index) => <li key={index}>{ticket.quantity} × {ticket.name}</li>)}</ul>}
          <Link className="af-button af-button-small af-outline" href={`/bookings/${booking.id}`} prefetch={false}>Open ticket <ArrowUpRight size={15} aria-hidden="true" /></Link>
        </div></div>
      </details>;
    })}</section> : !failed && <EmptyState title="No bookings on this page" text="Confirmed tickets appear here once guests book." />}
    {!listError && <AdminPagination href={number => `/admin?tab=bookings&event=${eventId}&page=${number}`} count={total ?? 0} page={page} />}
    </>}
  </>;
}
