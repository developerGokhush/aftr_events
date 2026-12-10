import Link from "next/link";
import { ArrowUpRight, CalendarDays, Coffee, Inbox, LayoutDashboard, LogOut, Mail, ScanLine, Settings, Ticket, Users, Utensils } from "lucide-react";
import { signOut } from "@/app/admin/actions";
import { Wordmark } from "./site";
import { LoadError } from "./states";

const sections = [
  { key: "overview", title: "Overview", href: "/admin", Icon: LayoutDashboard },
  { key: "events", title: "Events", href: "/admin?tab=events", Icon: CalendarDays },
  { key: "bookings", title: "Bookings", href: "/admin?tab=bookings", Icon: Ticket },
  { key: "dining", title: "Dining bookings", href: "/admin/dining", Icon: Utensils },
  { key: "customers", title: "Customers", href: "/admin/customers", Icon: Users },
  { key: "content", title: "Cafés & marketing", href: "/admin?tab=content", Icon: Coffee },
  { key: "enquiries", title: "Enquiries", href: "/admin?tab=enquiries", Icon: Inbox },
  { key: "site", title: "Site settings", href: "/admin?tab=site", Icon: Settings },
  { key: "reminders", title: "Reminders", href: "/send-reminders", Icon: Mail },
  { key: "scanner", title: "Ticket scanner", href: "/scanner", Icon: ScanLine },
];

export function AdminFrame({ current, children, canSignOut = true }: { current: string; children: React.ReactNode; canSignOut?: boolean }) {
  return <div className="af-admin">
    <header className="af-admin-header"><div className="af-wrap">
      <Link href="/admin" aria-label="Organizer dashboard" className="af-admin-logo"><Wordmark /><span>Organizer</span></Link>
      <div className="af-admin-top-actions"><Link href="/" className="af-admin-public">View site <ArrowUpRight size={15} /></Link>{canSignOut && <form action={signOut}><button className="af-button af-button-small af-outline"><LogOut size={15} /> Sign out</button></form>}</div>
    </div></header>
    <div className="af-wrap af-admin-layout">
      <aside className="af-admin-sidebar"><nav aria-label="Organizer navigation">{sections.map(({ key, title, href, Icon }) => <Link href={href} key={key} aria-current={current === key ? "page" : undefined}><Icon size={17} />{title}</Link>)}</nav></aside>
      <main className="af-admin-main">{children}</main>
    </div>
  </div>;
}

export function AdminHeading({ title, description, children }: { title: string; description?: string; children?: React.ReactNode }) {
  return <div className="af-admin-heading"><div><h1>{title}</h1>{description && <p>{description}</p>}</div>{children}</div>;
}

export function AdminError({ title, text }: { title: string; text?: string }) {
  return <LoadError compact title={title} text={text} />;
}
