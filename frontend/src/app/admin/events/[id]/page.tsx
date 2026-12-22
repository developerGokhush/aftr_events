import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowUpRight } from "lucide-react";
import { BackLink } from "@/components/ui/back-link";
import { AdminError, AdminFrame, AdminHeading, AdminStatus } from "@/components/admin/admin-shell";
import { EventCoupons } from "@/components/admin/admin-coupons";
import { EventForm } from "@/components/admin/admin-forms";
import { requireAdmin } from "@/utils/auth/organizer-session";
import { backendRead } from "@/utils/api";
import { uuidPattern } from "@/shared/aftr-model";
import { EmptyState } from "@/components/ui/states";
import { EventDetail } from "@/components/events/event-detail";
import { ListingControls } from "@/components/admin/listing-controls";

function EditorSections({ coupons = false }: { coupons?: boolean }) {
  return <nav className="af-admin-editor-nav" aria-label="Event editor sections">
    <a href="#event-edit-listing">Listing</a>
    <a href="#event-edit-publication">Host & publication</a>
    <a href="#event-edit-tickets">Tickets & inventory</a>
    <a href="#event-edit-fees">Fees</a>
    {coupons && <a href="#event-coupons">Coupons</a>}
  </nav>;
}

export default async function EventEditor({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string; view?: string; from?: string }> }) {
  await requireAdmin();
  const [{ id }, query] = await Promise.all([params, searchParams]);
  if (id !== "new" && !uuidPattern.test(id)) notFound();
  if (id === "new") {
    if (query.from && !uuidPattern.test(query.from)) notFound();
    const source = query.from ? await backendRead("organizer-event", { id: query.from }).catch(() => null) : undefined;
    const original = source?.[0].data;
    const sourceError = source === null || source?.[0].error || source?.[1].error;
    const copy = original && { ...original, id: undefined, edited_at: undefined, name: `${original.name.slice(0, 143)} (copy)`,
      publication_status: "draft", is_active: false, is_featured: false, starts_on: undefined, date: undefined, time: undefined };
    return <AdminFrame current="events">
      <BackLink href={query.from ? `/admin/events/${query.from}` : "/admin?tab=events"}>Back to {query.from ? "event editor" : "events"}</BackLink>
      <AdminHeading title={query.from ? "Duplicate event" : "Create an event"} description={query.from
        ? "Review the copied details and ticket tiers, enter the new schedule and save the draft."
        : "Add the details and ticket tiers, then choose when to publish."} />
      {sourceError ? <AdminError title="The source event couldn’t load" /> : query.from && !copy ? <EmptyState compact title="Source event not found" /> : <>
        <EditorSections />
        <EventForm key={query.from ?? "new"} event={copy || undefined} tickets={source?.[1].data?.map(tier => ({ ...tier, id: undefined })) ?? []} />
      </>}
    </AdminFrame>;
  }

  if (query.view === "preview") {
    const preview = await backendRead("organizer-event-preview", { id }).catch(() => null);
    if (!preview || preview.unavailable) return <AdminFrame current="events">
      <BackLink href={`/admin/events/${id}`}>Back to event editor</BackLink>
      <AdminHeading title="Event preview" /><AdminError title="The event preview couldn’t load" />
    </AdminFrame>;
    if (!preview.event) notFound();
    return <div className="af-site"><EventDetail event={preview.event} tickets={[]} inventoryError={false} preview /></div>;
  }

  const result = await backendRead("organizer-event", { id }).catch(() => null);
  if (!result) return <AdminFrame current="events">
    <BackLink href="/admin?tab=events">Back to events</BackLink>
    <AdminHeading title="Edit event" />
    <AdminError title="The event editor couldn’t load" />
  </AdminFrame>;
  const [{ data: event, error }, { data: tiers, error: tierError }, inventory, { data: coupons, error: couponError }] = result;
  if (!event && !error) return <AdminFrame current="events">
    <EmptyState heading="h1" title="Event not found" text="Choose an event from the organizer listings." href="/admin?tab=events" label="Back to events" back />
  </AdminFrame>;
  const publication = event?.publication_status ?? (event?.is_active ? "published" : "archived");
  return <AdminFrame current="events">
    <BackLink href="/admin?tab=events">Back to events</BackLink>
    <AdminHeading title={event?.name || "Edit event"} description="Update the listing, availability and organizer details.">
      {event && <AdminStatus tone={publication === "published" ? "positive" : publication === "draft" ? "attention" : "neutral"}>
        {publication === "published" ? "Published" : publication === "draft" ? "Draft" : "Archived"}
      </AdminStatus>}
    </AdminHeading>
    {event && <nav className="af-admin-listing-links" aria-label="Event actions">
      <Link className="af-button af-button-small af-outline" href={`/admin/events/${id}?view=preview`} prefetch={false}>Preview listing</Link>
      {publication !== "draft" && <Link className="af-button af-button-small af-outline" href={`/events/${id}`} prefetch={false}>View public page <ArrowUpRight size={15} aria-hidden="true" /></Link>}
      <Link className="af-button af-button-small af-outline" href={`/admin/events/new?from=${id}`} prefetch={false}>Duplicate as draft</Link>
      <Link className="af-button af-button-small af-outline" href={`/admin?tab=bookings&event=${id}`} prefetch={false}>View bookings</Link>
      <a className="af-button af-button-small af-outline" href="#event-edit-tickets">Manage ticket tiers</a>
      <a className="af-button af-button-small af-outline" href="#event-coupons">Manage coupons</a>
    </nav>}
    {query.saved === "1" && <p className="af-feedback mb-4" role="status">Event saved.</p>}
    {error || tierError ? <AdminError title="The event editor couldn’t load" /> : <>
      <EditorSections coupons={Boolean(event)} />
      {!inventory && <AdminError title="Ticket sales totals couldn’t load" />}
      {event && <ListingControls id={id} kind="event" published={publication === "published"} edited={event.edited_at} />}
      <EventForm key={`${id}:${event?.edited_at ?? ""}`} event={event ?? undefined} tickets={(tiers ?? []).map(tier => ({ ...tier, sold: inventory?.find(item => item.id === tier.id)?.sold }))} />
    </>}
    {event && (couponError
      ? <div id="event-coupons"><AdminError title="Event coupons couldn’t load" /></div>
      : <EventCoupons eventId={id} coupons={coupons ?? []} />)}
  </AdminFrame>;
}
