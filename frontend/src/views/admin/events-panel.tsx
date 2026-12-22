import Link from "next/link";
import Form from "next/form";
import { ArrowUpRight, Plus, Search } from "lucide-react";
import { AdminError, AdminHeading, AdminStatus } from "@/components/admin/admin-shell";
import { ListingMenu } from "@/components/admin/listing-menu";
import { EmptyState } from "@/components/ui/states";
import { backendRead } from "@/utils/api";
import { AdminPagination, adminPageNumber, type AdminParams } from "./admin-pagination";
import { isUpcoming, type EventRecord } from "@/shared/aftr-public-model";

function EventStatus({ event }: { event: EventRecord }) {
  if (event.publication_status === "draft") return <AdminStatus tone="attention">Draft</AdminStatus>;
  if (event.publication_status === "archived") return <AdminStatus>Archived</AdminStatus>;
  if (isUpcoming(event)) return <AdminStatus tone="positive">Published</AdminStatus>;
  return <AdminStatus>Past</AdminStatus>;
}

export function EventRow({ event }: { event: EventRecord }) {
  return <Link className="af-admin-row" href={`/admin/events/${event.id}`} prefetch={false}>
    <span><b>{event.name}</b><small>{[event.date, event.venue].filter(Boolean).join(" · ")}</small></span>
    <EventStatus event={event} /><ArrowUpRight size={16} aria-hidden="true" />
  </Link>;
}

export async function EventsPanel({ params }: { params: AdminParams }) {
  const page = adminPageNumber(params.page);
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 120) : "";
  const result = await backendRead("organizer-events", { page, q }).catch(() => null);
  const { data, count, error } = result ?? {};
  const unavailable = !result || Boolean(error);
  return <>
    <AdminHeading title="Events" description="Create, edit, publish or archive experiences."><Link className="af-button af-black" href="/admin/events/new"><Plus size={17} /> Create event</Link></AdminHeading>
    {params.notice === "deleted" && <p className="af-feedback" role="status">Event deleted.</p>}
    <Form action="/admin" scroll={false} className="af-panel af-form af-admin-toolbar" aria-label="Search events">
      <input type="hidden" name="tab" value="events" />
      <label className="af-admin-search-field">Event name<input type="search" name="q" defaultValue={q} maxLength={120} placeholder="Search by event name" /></label>
      <button type="submit" className="af-button af-black"><Search size={15} aria-hidden="true" /> Search</button>
      {q && <Link href="/admin?tab=events" scroll={false} className="af-button af-outline">Clear search</Link>}
    </Form>
    {unavailable ? <AdminError title="Events couldn’t load" /> : data?.length ? <section className="af-panel af-admin-records">
      <div className="af-admin-heading"><h2>Event listings</h2><span className="af-admin-record-meta">{count ?? 0} events</span></div>
      <div className="af-admin-table-wrap"><table className="af-admin-table">
        <caption className="sr-only">Event listings</caption>
        <thead><tr><th scope="col">Event</th><th scope="col" className="af-admin-table-detail">Date and time</th><th scope="col" className="af-admin-table-detail">Venue</th><th scope="col">Status</th><th scope="col">Actions</th></tr></thead>
        <tbody>{data.map(event => <tr key={event.id}>
          <td><Link href={`/admin/events/${event.id}`} prefetch={false}>{event.name}</Link>{event.category && <small>{event.category}</small>}
            <small className="af-admin-compact-meta">{[event.date || event.starts_on, event.time, event.venue].filter(Boolean).join(" · ")}</small></td>
          <td className="af-admin-table-detail">{event.date || event.starts_on || "—"}{event.time && <small>{event.time}</small>}</td>
          <td className="af-admin-table-detail">{event.venue || "—"}</td>
          <td><EventStatus event={event} /></td>
          <td><ListingMenu id={event.id} kind="event" title={event.name} editHref={`/admin/events/${event.id}`}
            published={(event.publication_status ?? (event.is_active ? "published" : "archived")) === "published"} edited={event.edited_at} /></td>
        </tr>)}</tbody>
      </table></div>
    </section> :
      <EmptyState title={q ? "No matching events" : page > 1 ? "No events on this page" : "No events yet"}
        href={q || page > 1 ? "/admin?tab=events" : "/admin/events/new"} label={q || page > 1 ? "All events" : "Create event"} />}
    {!unavailable && <AdminPagination href={number => `/admin?${new URLSearchParams({ tab: "events", page: String(number), ...(q && { q }) })}`} page={page} count={count ?? 0} />}
  </>;
}
