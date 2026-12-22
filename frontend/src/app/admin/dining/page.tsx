import Link from "next/link";
import { Suspense } from "react";
import { ContentSwap } from "@/components/motion/content-swap";
import { ChevronDown } from "lucide-react";
import { AdminError, AdminFrame, AdminHeading, AdminStatus } from "@/components/admin/admin-shell";
import { DiningDecisionForm } from "@/components/dining/dining-forms";
import { AdminPanelSkeleton } from "@/components/ui/route-skeletons";
import { EmptyState } from "@/components/layout/site";
import { requireAdmin } from "@/utils/auth/organizer-session";
import { backendRead } from "@/utils/api";
import { diningStatusLabel, formatDiningDate, type DiningStatus } from "@/shared/aftr-dining";
import { money, uuidPattern } from "@/shared/aftr-model";

const pageSize = 30;
const statuses = Object.keys(diningStatusLabel) as DiningStatus[];
const tone = { requested: "attention", payment_due: "info", confirmed: "positive", declined: "negative" } as const;

function diningLink(status?: DiningStatus, page?: number, cafe?: string) {
  const query = new URLSearchParams({ ...(status && { status }), ...(page && { page: String(page) }), ...(cafe && { cafe }) });
  return query.size ? `/admin/dining?${query}` : "/admin/dining";
}

async function DiningResults({ page, status, cafe }: { page: number; status?: DiningStatus; cafe?: string }) {
  const result = await backendRead("organizer-dining", { page, status, cafe }).catch(() => null);
  const requests = result?.data ?? [];
  const unavailable = !result || Boolean(result.error);

  return <>
    {unavailable ? <AdminError title="Dining bookings couldn’t load" text={result?.error?.code === "PGRST205" ? "Apply the dining reservations migration to enable table requests." : undefined} /> : requests.length ?
      <section className="af-panel af-admin-records">
        <div className="af-admin-heading"><h2>Reservations</h2><span className="af-admin-record-meta">Times shown in IST</span></div>
        {requests.slice(0, pageSize).map(booking => <details className="af-admin-record-row" key={booking.id}>
          <summary>
            <span className="af-break"><b>{booking.cafe_title}</b><span className="af-admin-record-meta">{booking.customer_email}</span></span>
            <span className="af-admin-summary-meta">{formatDiningDate(booking.starts_at)}<span className="af-admin-record-meta">{booking.guests} {booking.guests === 1 ? "guest" : "guests"}</span></span>
            <AdminStatus tone={tone[booking.status]}>{diningStatusLabel[booking.status]}</AdminStatus>
            <ChevronDown size={16} aria-hidden="true" />
          </summary>
          <div className="af-disclosure-body"><div className="af-admin-record-detail">
            <dl className="af-admin-enquiry-facts">
              <div><dt>Reservation ID</dt><dd>{booking.id}</dd></div>
              <div><dt>Payment</dt><dd>{booking.amount_due > 0 ? `${booking.paid_at ? "Paid" : "Amount due"} ${money(booking.amount_due / 100)}` : booking.status === "requested" ? "Set when approving" : "No payment required"}</dd></div>
            </dl>
            {booking.status === "requested" && <DiningDecisionForm id={booking.id} />}
          </div></div>
        </details>)}
      </section> : <EmptyState title={status ? "No reservations with this status" : "No dining requests on this page"}
        text={status ? "Choose another status to see more reservations." : "Table requests from venue pages will appear here."} />}
    {(!unavailable && (page > 1 || requests.length > pageSize)) && <nav className="af-admin-pagination" aria-label="Dining request pages">
      <span>Page {page}</span>
      <div>{page > 1 && <Link className="af-button af-button-small af-outline" scroll={false} href={diningLink(status, page - 1, cafe)}>Previous</Link>}
        {requests.length > pageSize && <Link className="af-button af-button-small af-outline" scroll={false} href={diningLink(status, page + 1, cafe)}>Next</Link>}</div>
    </nav>}
  </>;
}

export default async function DiningAdmin({ searchParams }: { searchParams: Promise<{ page?: string; status?: string; cafe?: string }> }) {
  await requireAdmin();
  const { page: raw, status: requested, cafe: requestedCafe } = await searchParams;
  const cafe = typeof requestedCafe === "string" && uuidPattern.test(requestedCafe) ? requestedCafe : undefined;
  const page = /^\d{1,5}$/.test(raw ?? "") ? Math.max(1, Number(raw)) : 1;
  const status = statuses.find(item => item === requested);
  return <AdminFrame current="dining">
    <AdminHeading title="Dining bookings" description={cafe ? "Showing reservations for the selected café." : "Review table requests, confirm availability and set any payment due."} />
    {cafe && <nav className="af-admin-listing-links" aria-label="Café reservation filter">
      <Link className="af-button af-button-small af-outline" href={`/admin?tab=content&kind=cafe&edit=${cafe}`}>Back to café editor</Link>
      <Link className="af-button af-button-small af-outline" scroll={false} href={diningLink()}>Show all cafés</Link>
    </nav>}
    <nav className="af-filters" aria-label="Reservation status">
      <Link scroll={false} href={diningLink(undefined, undefined, cafe)} aria-current={status ? undefined : "page"}>All reservations</Link>
      {statuses.map(item => <Link key={item} scroll={false} href={diningLink(item, undefined, cafe)} aria-current={status === item ? "page" : undefined}>{diningStatusLabel[item]}</Link>)}
    </nav>
    <ContentSwap><Suspense fallback={<AdminPanelSkeleton page="dining" heading={false} />}>
      <div className="af-admin-swap-panel af-stream-content" key={`${page}:${status ?? ""}:${cafe ?? ""}`}><DiningResults page={page} status={status} cafe={cafe} /></div>
    </Suspense></ContentSwap>
  </AdminFrame>;
}
