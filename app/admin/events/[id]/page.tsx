import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowUpRight, Tag } from "lucide-react";
import { AdminError, AdminFrame, AdminHeading } from "@/components/aftr/admin";
import { EventCoupons, type EventCoupon } from "@/components/aftr/admin-coupons";
import { EventForm } from "@/components/aftr/admin-forms";
import { requireAdmin } from "@/lib/admin-auth";
import { aftrDb } from "@/lib/aftr-db";
import { uuidPattern } from "@/lib/aftr-model";
import { loadTicketAvailability } from "@/lib/load-ticket-availability";

export default async function EventEditor({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string }> }) {
  await requireAdmin();
  const [{ id }, query] = await Promise.all([params, searchParams]);
  if (id !== "new" && !uuidPattern.test(id)) notFound();
  if (id === "new") return <AdminFrame current="events">
    <Link className="af-back" href="/admin?tab=events"><ArrowLeft size={15} /> All events</Link>
    <AdminHeading title="Create an event" description="Add the details and ticket tiers, then choose when to publish." />
    <EventForm tickets={[]} />
  </AdminFrame>;

  const db = aftrDb();
  const [{ data: event, error }, { data: tiers, error: tierError }, inventory, { data: coupons, error: couponError }] = await Promise.all([
    db.from("events").select("*").eq("id", id).maybeSingle(),
    db.from("ticket_types").select("*").eq("event_id", id).order("created_at"),
    loadTicketAvailability([id], { includeUnlisted: true }).catch(() => null),
    db.from("coupons").select("id,name,offer_type,off_value,is_active").eq("event_id", id).order("created_at").returns<EventCoupon[]>(),
  ]);
  if (!event && !error) notFound();
  return <AdminFrame current="events">
    <Link className="af-back" href="/admin?tab=events"><ArrowLeft size={15} /> All events</Link>
    <AdminHeading title={event?.name || "Edit event"} description="Update the listing, availability and organizer details.">
      {event && <div className="af-admin-coupon-actions">
        <a className="af-button af-outline" href="#event-coupons"><Tag size={16} aria-hidden="true" /> Coupons</a>
        {event.publication_status !== "draft" && <Link className="af-button af-outline" href={`/events/${id}`}>View public page <ArrowUpRight size={16} /></Link>}
      </div>}
    </AdminHeading>
    {query.saved === "1" && <p className="af-feedback mb-4" role="status">Event saved.</p>}
    {error || tierError ? <AdminError title="The event editor couldn’t load" /> : <>
      {!inventory && <AdminError title="Ticket sales totals couldn’t load" />}
      <EventForm key={`${id}:${event?.edited_at ?? ""}`} event={event ?? undefined} tickets={(tiers ?? []).map(tier => ({ ...tier, sold: inventory?.find(item => item.id === tier.id)?.sold }))} />
    </>}
    {event && (couponError
      ? <div id="event-coupons"><AdminError title="Event coupons couldn’t load" /></div>
      : <EventCoupons eventId={id} coupons={coupons ?? []} />)}
  </AdminFrame>;
}
