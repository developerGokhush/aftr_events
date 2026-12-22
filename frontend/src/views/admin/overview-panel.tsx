import Link from "next/link";
import { ArrowRight, ArrowUpRight, CalendarDays, Inbox, Mail, Plus, ScanLine, Ticket, Utensils } from "lucide-react";
import { AdminError, AdminHeading, AdminMetric } from "@/components/admin/admin-shell";
import { EmptyState } from "@/components/ui/states";
import { backendRead } from "@/utils/api";
import { EventRow } from "./events-panel";
import { AnimatedNumber } from "@/components/motion/animated-number";

export async function Overview() {
  const result = await backendRead("organizer-overview").catch(() => null);
  const heading = <AdminHeading title="Operations overview" description="Track events, bookings, check-ins and enquiries across AFTR.">
    <Link className="af-button af-black" href="/admin/events/new"><Plus size={17} aria-hidden="true" /> Create event</Link>
  </AdminHeading>;
  if (!result) return <>{heading}<AdminError title="The organizer overview couldn’t load" /></>;
  const [events, bookings, scans, enquiries] = result;
  const metrics = [
    { label: "Events", value: events.count, href: "/admin?tab=events", Icon: CalendarDays },
    { label: "Bookings", value: bookings.count, href: "/admin?tab=bookings", Icon: Ticket },
    { label: "Check-ins", value: scans.count, href: "/scanner", Icon: ScanLine },
    { label: "New enquiries", value: enquiries.count, href: "/admin?tab=enquiries&status=new", Icon: Inbox },
  ];
  return <>
    {heading}
    <div data-af-scroll-grid="" className="af-metrics">{metrics.map(({ label, value, href, Icon }) => <AdminMetric key={label} label={label} href={href} icon={<Icon size={16} aria-hidden="true" />}>
      {value == null ? "—" : <AnimatedNumber value={value} />}
    </AdminMetric>)}</div>
    {enquiries.error && <AdminError title="Enquiry totals couldn’t load" text={enquiries.error.code === "PGRST205" ? "Apply the AFTR platform migration to enable the inbox." : undefined} />}
    {(events.error || bookings.error || scans.error) && <AdminError title="Some organizer metrics couldn’t load" />}
    <div className="af-admin-overview">
      <section className="af-panel">
        <div className="af-admin-heading"><h2>Recent events</h2><Link href="/admin?tab=events" className="af-button af-button-small af-outline">All events <ArrowRight size={15} aria-hidden="true" /></Link></div>
        <div className="af-admin-list">{(events.data ?? []).map(event => <EventRow key={event.id} event={event} />)}</div>
        {!events.error && !events.data?.length && <EmptyState compact title="No events yet" href="/admin/events/new" label="Create event" />}
      </section>
      <section className="af-panel af-admin-quick-links">
        <h2>Quick actions</h2>
        <div className="af-admin-list">
          <Link className="af-admin-row" href="/scanner"><ScanLine size={17} aria-hidden="true" /><b>Open ticket scanner</b><ArrowUpRight size={15} aria-hidden="true" /></Link>
          <Link className="af-admin-row" href="/create_booking"><Ticket size={17} aria-hidden="true" /><b>Record a manual booking</b><ArrowUpRight size={15} aria-hidden="true" /></Link>
          <Link className="af-admin-row" href="/admin/dining?status=requested"><Utensils size={17} aria-hidden="true" /><b>Review dining requests</b><ArrowUpRight size={15} aria-hidden="true" /></Link>
          <Link className="af-admin-row" href="/send-reminders"><Mail size={17} aria-hidden="true" /><b>Send event reminders</b><ArrowUpRight size={15} aria-hidden="true" /></Link>
        </div>
      </section>
    </div>
  </>;
}
