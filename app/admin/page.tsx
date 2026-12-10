import Link from "next/link";
import { Suspense } from "react";
import { ArrowRight, ArrowUpRight, CalendarDays, Plus, ScanLine, Ticket } from "lucide-react";
import { AdminError, AdminFrame, AdminHeading } from "@/components/aftr/admin";
import { ContentForm, EnquiryStatus, LoginForm, RedeemForm, SiteForm } from "@/components/aftr/admin-forms";
import { AdminPanelSkeleton } from "@/components/aftr/route-skeletons";
import { RetryButton } from "@/components/aftr/retry-button";
import { LoadingArea, Skeleton } from "@/components/aftr/skeleton";
import { EmptyState, Wordmark } from "@/components/aftr/site";
import { adminConfigured, isAdmin } from "@/lib/admin-auth";
import { loadCollectedTotal, loadEventRows, summarizeEventBookings } from "@/lib/admin-booking-totals";
import { aftrDb } from "@/lib/aftr-db";
import { contentKinds, contentLabels, money, uuidPattern, type ContentKind } from "@/lib/aftr-model";
import { getSite, isUpcoming, type EventRecord, type SiteItem } from "@/lib/aftr-public";

type AdminParams = { tab?: string; kind?: string; edit?: string; event?: string; page?: string };
const formatter = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });
const numberFormat = new Intl.NumberFormat("en-IN");
const pageSize = 40;
const pageOf = (raw?: string) => Math.max(1, Math.min(100000, Number.parseInt(raw ?? "1", 10) || 1));

function Pagination({ href, page, count }: { href: (page: number) => string; page: number; count: number }) {
  return (page > 1 || count > pageSize) && <div className="af-actions">
    {page > 1 && <Link className="af-button af-outline" href={href(page - 1)}>Previous</Link>}
    <span>Page {page} of {Math.max(1, Math.ceil(count / pageSize))}</span>
    {page * pageSize < count && <Link className="af-button af-outline" href={href(page + 1)}>Next</Link>}
  </div>;
}

async function Overview() {
  const db = aftrDb();
  const [events, bookings, scans, enquiries] = await Promise.all([
    db.from("events").select("*", { count: "exact" }).order("created_at", { ascending: false }).limit(6),
    db.from("bookings").select("id", { count: "exact", head: true }),
    db.from("scanned_tickets").select("id", { count: "exact", head: true }),
    db.from("aftr_enquiries").select("id", { count: "exact", head: true }).eq("status", "new").neq("kind", "Newsletter"),
  ]);
  const metrics = [["Events", events.count], ["Bookings", bookings.count], ["Check-ins", scans.count], ["New enquiries", enquiries.count]] as const;
  return <>
    <AdminHeading title="Organizer dashboard" description="Manage AFTR events, tickets, café partnerships and site content."><Link className="af-button af-black" href="/admin/events/new"><Plus size={17} /> Create event</Link></AdminHeading>
    <div className="af-metrics">{metrics.map(([label, value]) => <div className="af-panel" key={label}><span>{label}</span><strong>{value ?? "—"}</strong></div>)}</div>
    {enquiries.error && <AdminError title="Enquiry totals couldn’t load" text={enquiries.error.code === "PGRST205" ? "Apply the AFTR platform migration to enable the inbox." : undefined} />}
    {(events.error || bookings.error || scans.error) && <AdminError title="Some organizer metrics couldn’t load" />}
    <section className="af-panel">
      <div className="af-admin-heading"><h2>Recent events</h2><Link href="/admin?tab=events" className="af-button af-outline">All events <ArrowRight size={15} /></Link></div>
      <div className="af-admin-list">{(events.data ?? []).map(event => <EventRow key={event.id} event={event} />)}</div>
      {!events.error && !events.data?.length && <EmptyState compact title="No events yet" text="Create your first event to see it here." href="/admin/events/new" label="Create event" />}
    </section>
    <div className="af-admin-shortcuts">
      <Link className="af-panel" href="/scanner"><ScanLine size={22} /><b>Open ticket scanner</b><ArrowUpRight size={17} /></Link>
      <Link className="af-panel" href="/create_booking"><Ticket size={22} /><b>Record a manual booking</b><ArrowUpRight size={17} /></Link>
      <Link className="af-panel" href="/send-reminders"><CalendarDays size={22} /><b>Send event reminders</b><ArrowUpRight size={17} /></Link>
    </div>
  </>;
}

function EventRow({ event }: { event: EventRecord }) {
  const status = event.publication_status === "draft" ? "Draft" : isUpcoming(event) ? "Published" : event.publication_status === "archived" ? "Archived" : "Past";
  return <Link className="af-admin-row" href={`/admin/events/${event.id}`}><span><b>{event.name}</b><small>{[event.date, event.venue].filter(Boolean).join(" · ")}</small></span><span className="af-admin-tag">{status}</span><ArrowUpRight size={17} /></Link>;
}

async function EventsPanel({ params }: { params: AdminParams }) {
  const page = pageOf(params.page);
  const { data, count, error } = await aftrDb().from("events").select("*", { count: "exact" }).order("created_at", { ascending: false }).order("id").range((page - 1) * pageSize, page * pageSize - 1);
  return <>
    <AdminHeading title="Events" description="Create, edit, publish or archive experiences."><Link className="af-button af-black" href="/admin/events/new"><Plus size={17} /> Create event</Link></AdminHeading>
    {error ? <AdminError title="Events couldn’t load" /> : data?.length ? <div className="af-panel af-admin-list">{data.map(event => <EventRow key={event.id} event={event} />)}</div> :
      <EmptyState title={page > 1 ? "No events on this page" : "No events yet"} href={page > 1 ? "/admin?tab=events" : "/admin/events/new"} label={page > 1 ? "All events" : "Create event"} />}
    {!error && <Pagination href={number => `/admin?tab=events&page=${number}`} page={page} count={count ?? 0} />}
  </>;
}

type Booking = { id: string; created_at: string; user_name: string; user_email: string; user_phone: string; payment_id: string; tickets: { name: string; quantity: number; price?: number }[] };

function BookingMetric({ label, value, note, retry }: { label: string; value: string; note?: string; retry?: boolean }) {
  return <div className="af-panel"><span>{label}</span><strong>{value}</strong>{note && <span>{note}</span>}{retry && <div className="mt-2"><RetryButton small /></div>}</div>;
}

async function CollectedMetric({ payments }: { payments: Parameters<typeof loadCollectedTotal>[0] | undefined }) {
  const total = payments ? await loadCollectedTotal(payments) : null;
  const estimated = total?.estimated ? "Includes estimated payments" : "Before refunds";
  const note = total?.amount == null ? "Payment total unavailable" : total.incomplete ?
    (total.estimated ? "Partial estimate" : "Partial total") : estimated;
  const value = total?.amount == null ? "—" : `${total.estimated ? "≈" : ""}${money(total.amount / 100)}`;
  return <BookingMetric label="Total amount collected" value={value} note={note} retry={total?.incomplete} />;
}

async function BookingsPanel({ params }: { params: AdminParams }) {
  const db = aftrDb();
  const page = pageOf(params.page);
  const { data: events, error: eventsError } = await db.from("events").select("id,name").order("created_at", { ascending: false });
  const eventId = events?.find(event => event.id === params.event)?.id ?? events?.[0]?.id;
  const [list, allBookings, allScans] = eventId ? await Promise.all([
    db.from("bookings").select("id,created_at,user_name,user_email,user_phone,payment_id,tickets", { count: "exact" }).eq("event_id", eventId).order("created_at", { ascending: false }).order("id").range((page - 1) * pageSize, page * pageSize - 1),
    loadEventRows<Pick<Booking, "id" | "tickets" | "payment_id">>((after, limit) => {
      const query = db.from("bookings").select("id,tickets,payment_id").eq("event_id", eventId).order("id").limit(limit);
      return after ? query.gt("id", after) : query;
    }),
    loadEventRows<{ id: string; booking_id: string }>((after, limit) => {
      const query = db.from("scanned_tickets").select("id,booking_id").eq("event_id", eventId).order("id").limit(limit);
      return after ? query.gt("id", after) : query;
    }),
  ]) : [null, eventsError ? null : [], eventsError ? null : []];
  const bookings = (list?.data ?? []) as Booking[];
  const scanned = allScans ? new Set(allScans.map(scan => scan.booking_id)) : null;
  const metrics = allBookings ? summarizeEventBookings(allBookings, scanned) : null;
  const total = allBookings?.length ?? list?.count;
  const count = (value: number | null | undefined) => value == null ? "—" : numberFormat.format(value);
  const failed = eventsError || list?.error || !allBookings || !allScans;
  return <>
    <AdminHeading title="Bookings" description="Monitor confirmed bookings and gate check-ins by event."><Link className="af-button af-outline" href="/create_booking">Record booking <ArrowUpRight size={16} /></Link></AdminHeading>
    {!!events?.length && <form action="/admin" className="af-form af-panel af-admin-inline-form">
      <input name="tab" type="hidden" value="bookings" /><label>Event<select name="event" defaultValue={eventId}>{events.map(event => <option key={event.id} value={event.id}>{event.name}</option>)}</select></label><button className="af-button af-black">View bookings</button>
    </form>}
    {failed && <AdminError title="Some booking or scan data couldn’t load" />}
    {!eventId && !eventsError && <EmptyState title="No events to show bookings for" href="/admin/events/new" label="Create event" />}
    {eventId && <>
    <section className="af-metrics af-booking-metrics" aria-label="Selected event totals">
      <BookingMetric label="Bookings" value={count(total)} />
      <BookingMetric label="Tickets sold" value={count(metrics?.sold)} />
      <BookingMetric label="Scanned tickets" value={count(metrics?.scannedTickets)} note="Tickets in checked-in bookings" />
      <Suspense key={eventId} fallback={<div className="af-panel">
        <span>Total amount collected</span><LoadingArea label="Checking payments"><Skeleton width={85} height={27} /></LoadingArea>
      </div>}>
        <CollectedMetric payments={metrics?.payments} />
      </Suspense>
    </section>
    {bookings.length ? <div className="af-panel af-admin-list">{bookings.map(booking => {
      const tickets = Array.isArray(booking.tickets) ? booking.tickets : [];
      const subtotal = tickets.reduce((sum, ticket) => sum + (Number(ticket.price) || 0) * (Number(ticket.quantity) || 0), 0);
      return <details className="af-admin-booking" key={booking.id}>
        <summary className="af-admin-row"><span><b>{booking.user_name}</b><small>{formatter.format(new Date(booking.created_at))}</small></span><span className="af-admin-tag">{scanned ? (scanned.has(booking.id) ? "Checked in" : "Confirmed") : "Scan status unavailable"}</span></summary>
        <div className="af-booking-detail af-break"><p>{booking.user_email} · {booking.user_phone}</p><p>Payment reference {booking.payment_id}</p><ul>{tickets.map((ticket, index) => <li key={index}>{ticket.quantity} × {ticket.name}</li>)}</ul><p>Ticket subtotal {money(subtotal)}</p><Link className="af-back" href={`/bookings/${booking.id}`}>Open ticket <ArrowUpRight size={15} /></Link></div>
      </details>;
    })}</div> : !failed && <EmptyState title="No bookings on this page" text="Confirmed tickets appear here once guests book." />}
    {!list?.error && <Pagination href={number => `/admin?tab=bookings&event=${eventId}&page=${number}`} count={total ?? 0} page={page} />}
    </>}
  </>;
}

async function ContentPanel({ params }: { params: AdminParams }) {
  const kind = contentKinds.find(value => value === params.kind) ?? "cafe";
  const db = aftrDb();
  const [{ data, error }, { data: cafes, error: cafeError }] = await Promise.all([
    db.from("aftr_content").select("*").eq("kind", kind).order("sort_order").order("title"),
    db.from("aftr_content").select("*").eq("kind", "cafe").order("title"),
  ]);
  const entries = (data ?? []) as SiteItem[];
  const editing = entries.find(item => item.id === params.edit);
  const href = (key: ContentKind) => `/admin?tab=content&kind=${key}`;
  return <>
    <AdminHeading title="Cafés & marketing" description="Manage café listings, offer passes, agency services, portfolio work and packages." />
    <div className="af-filters">{contentKinds.map(key => <Link key={key} href={href(key)} aria-current={kind === key ? "page" : undefined}>{contentLabels[key]}</Link>)}</div>
    {error || cafeError ? <AdminError title="Site content couldn’t load" text={(error?.code ?? cafeError?.code) === "PGRST205" ? "Apply the AFTR platform migration to enable content storage." : undefined} /> : <div className="af-admin-columns">
      <div className="af-stack">
        <section className="af-panel"><h2>{contentLabels[kind]}</h2><div className="af-admin-list">
          {entries.map(item => <Link className="af-admin-row" href={`${href(kind)}&edit=${item.id}`} key={item.id}><b>{item.title}</b><span className="af-admin-tag">{item.published ? "Published" : "Draft"}</span></Link>)}
        </div>{!entries.length && <EmptyState compact title="No entries yet" text="Create an entry using the form on this page." />}</section>
        {kind === "offer" && <OfferRedemptionPanel />}
      </div>
      <section className="af-panel"><div className="af-admin-heading"><h2>{editing ? "Edit entry" : "New entry"}</h2>{editing && <Link className="af-button af-button-small af-outline" href={href(kind)}>New entry</Link>}</div>
        <ContentForm key={`${kind}:${editing?.id ?? "new"}`} kind={kind} item={editing} cafes={(cafes ?? []) as SiteItem[]} />
      </section>
    </div>}
  </>;
}

async function OfferRedemptionPanel() {
  const db = aftrDb();
  const [claims, redeemed] = await Promise.all([
    db.from("aftr_offer_claims").select("id", { count: "exact", head: true }),
    db.from("aftr_offer_claims").select("id", { count: "exact", head: true }).not("redeemed_at", "is", null),
  ]);
  return <section className="af-panel af-stack"><div><h2>Offer redemption</h2><p>{claims.count ?? "—"} claimed · {redeemed.count ?? "—"} redeemed</p></div>
    {(claims.error || redeemed.error) && <AdminError title="Offer redemption totals couldn’t load" />}
    <RedeemForm />
  </section>;
}

async function EnquiriesPanel({ params }: { params: AdminParams }) {
  const page = pageOf(params.page);
  const newsletters = params.kind === "newsletter";
  const query = aftrDb().from("aftr_enquiries").select("*", { count: "exact" }).order("created_at", { ascending: false }).order("id").range((page - 1) * pageSize, page * pageSize - 1);
  const { data, error, count } = await (newsletters ? query.eq("kind", "Newsletter") : query.neq("kind", "Newsletter"));
  return <>
    <AdminHeading title="Inbox" description="Review organizer pitches, contact messages and marketing briefs." />
    <div className="af-filters"><Link href="/admin?tab=enquiries" aria-current={!newsletters ? "page" : undefined}>Enquiries</Link><Link href="/admin?tab=enquiries&kind=newsletter" aria-current={newsletters ? "page" : undefined}>Newsletter subscribers</Link></div>
    {error ? <AdminError title="The inbox couldn’t load" text={error.code === "PGRST205" ? "Apply the AFTR platform migration to enable the inbox." : undefined} /> : data?.length ?
      <div className="af-stack">{data.map(entry => <article key={entry.id} className="af-panel af-stack af-break">
        <div><span className="af-marker">{entry.kind} · {formatter.format(new Date(entry.created_at))}</span><h3>{newsletters ? entry.email : entry.name}</h3>{!newsletters && <a href={`mailto:${entry.email}`}>{entry.email}</a>}</div>
        {!newsletters && <><p className="af-content-text">{entry.message}</p><EnquiryStatus id={entry.id} status={entry.status} /></>}
      </article>)}</div> : <EmptyState title={newsletters ? "No subscribers yet" : "No enquiries yet"} text="New submissions will appear here." />}
    {!error && <Pagination href={number => `/admin?tab=enquiries${newsletters ? "&kind=newsletter" : ""}&page=${number}`} count={count ?? 0} page={page} />}
  </>;
}

async function SiteSettingsPanel() {
  const { settings, unavailable } = await getSite();
  return <><AdminHeading title="Site settings" description="Edit the home page, about page and public contact details." />
    {unavailable ? <AdminError title="Site settings couldn’t load" /> : <div className="af-panel"><SiteForm settings={settings} /></div>}
  </>;
}

export default async function AdminPage({ searchParams }: { searchParams: Promise<AdminParams> }) {
  if (!await isAdmin()) {
    const configured = adminConfigured();
    return <main className="af-admin af-login"><div className="af-panel"><Link href="/" aria-label="AFTR home"><Wordmark /></Link><h1>Organizer login</h1><p>Manage the AFTR website and its events.</p>
      {!configured && <p className="af-feedback is-error">Set AFTR_ADMIN_PASSWORD to a password of at least 16 characters on the server to enable sign-in.</p>}<LoginForm configured={configured} /></div></main>;
  }

  const params = await searchParams;
  const tabs = ["events", "bookings", "content", "enquiries", "site"] as const;
  const tab = tabs.find(item => item === params.tab) ?? "overview";
  if (params.edit && !uuidPattern.test(params.edit)) params.edit = undefined;
  return <AdminFrame current={tab}>
    <Suspense key={JSON.stringify([tab, params.kind, params.edit, params.event, params.page])} fallback={<AdminPanelSkeleton page={tab} />}>
      {tab === "overview" && <Overview />}
      {tab === "events" && <EventsPanel params={params} />}
      {tab === "bookings" && <BookingsPanel params={params} />}
      {tab === "content" && <ContentPanel params={params} />}
      {tab === "enquiries" && <EnquiriesPanel params={params} />}
      {tab === "site" && <SiteSettingsPanel />}
    </Suspense>
  </AdminFrame>;
}
