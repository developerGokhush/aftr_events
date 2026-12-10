import Link from "next/link";
import { Suspense } from "react";
import { AdminError, AdminFrame, AdminHeading } from "@/components/aftr/admin";
import { DiningDecisionForm } from "@/components/aftr/dining-forms";
import { AdminPanelSkeleton } from "@/components/aftr/route-skeletons";
import { EmptyState } from "@/components/aftr/site";
import { requireAdmin } from "@/lib/admin-auth";
import { aftrDb } from "@/lib/aftr-db";
import { diningColumns, diningStatusLabel, formatDiningDate, type DiningReservation } from "@/lib/aftr-dining";
import { money } from "@/lib/aftr-model";

const pageSize = 30;
type OrganizerReservation = DiningReservation & { customer_email: string };

async function DiningResults({ page }: { page: number }) {
  const { data, error } = await aftrDb().from("aftr_dining_reservations").select(`${diningColumns},customer_email`)
    .order("created_at", { ascending: false }).order("id").range((page - 1) * pageSize, page * pageSize).overrideTypes<OrganizerReservation[], { merge: false }>();
  const requests = data ?? [];

  return <>
    {error ? <AdminError title="Dining bookings couldn’t load" text={error.code === "PGRST205" ? "Apply the dining reservations migration to enable table requests." : undefined} /> : requests.length ?
      <div className="af-stack">{requests.slice(0, pageSize).map(booking => <article className="af-panel af-stack" key={booking.id}>
        <div className="af-dining-card-heading"><div><h2>{booking.cafe_title}</h2><p>{formatDiningDate(booking.starts_at)} · {booking.guests} {booking.guests === 1 ? "guest" : "guests"}</p></div><span className="af-admin-tag">{diningStatusLabel[booking.status]}</span></div>
        <p className="af-break">{booking.customer_email}</p>
        {booking.amount_due > 0 && <p>{booking.paid_at ? "Paid" : "Amount due"} {money(booking.amount_due / 100)}</p>}
        {booking.status === "requested" && <DiningDecisionForm id={booking.id} />}
      </article>)}</div> : <EmptyState title="No dining requests on this page" text="Table requests from venue pages will appear here." />}
    {(!error && (page > 1 || requests.length > pageSize)) && <nav className="af-actions" aria-label="Dining request pages">
      {page > 1 && <Link className="af-button af-button-small af-outline" href={`/admin/dining?page=${page - 1}`}>Previous</Link>}
      {requests.length > pageSize && <Link className="af-button af-button-small af-outline" href={`/admin/dining?page=${page + 1}`}>Next</Link>}
    </nav>}
  </>;
}

export default async function DiningAdmin({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  await requireAdmin();
  const { page: raw } = await searchParams;
  const page = /^\d{1,5}$/.test(raw ?? "") ? Math.max(1, Number(raw)) : 1;
  return <AdminFrame current="dining">
    <AdminHeading title="Dining bookings" description="Review table requests, confirm availability and set any payment due." />
    <Suspense key={page} fallback={<AdminPanelSkeleton page="dining" heading={false} />}>
      <DiningResults page={page} />
    </Suspense>
  </AdminFrame>;
}
