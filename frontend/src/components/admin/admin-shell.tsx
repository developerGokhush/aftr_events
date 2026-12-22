import Link from "next/link";
import { ArrowUpRight, CalendarDays, ChevronDown, Coffee, Inbox, LayoutDashboard, LogOut, Mail, Menu, ScanLine, Settings, Ticket, Users, Utensils } from "lucide-react";
import { signOut } from "@/app/admin/actions";
import { Wordmark } from "@/components/layout/wordmark";
import { LoadError } from "@/components/ui/states";

const sections = [
  { title: "Operations", links: [
    { key: "overview", title: "Overview", href: "/admin", Icon: LayoutDashboard },
    { key: "events", title: "Events", href: "/admin?tab=events", Icon: CalendarDays },
    { key: "bookings", title: "Bookings", href: "/admin?tab=bookings", Icon: Ticket },
    { key: "dining", title: "Dining bookings", href: "/admin/dining", Icon: Utensils },
    { key: "customers", title: "Customers", href: "/admin/customers", Icon: Users },
    { key: "enquiries", title: "Enquiries", href: "/admin?tab=enquiries", Icon: Inbox },
  ] },
  { title: "Website", links: [
    { key: "content", title: "Cafés & marketing", href: "/admin?tab=content", Icon: Coffee },
    { key: "site", title: "Site settings", href: "/admin?tab=site", Icon: Settings },
  ] },
  { title: "Tools", links: [
    { key: "reminders", title: "Reminders", href: "/send-reminders", Icon: Mail },
    { key: "scanner", title: "Ticket scanner", href: "/scanner", Icon: ScanLine },
  ] },
] as const;

type Section = typeof sections[number]["links"][number]["key"];

function WorkspaceNavigation({ current }: { current: Section }) {
  return <nav aria-label="Organizer navigation">{sections.map(({ title, links }) =>
    <div className="af-admin-nav-group" key={title}>
      <p>{title}</p>
      {links.map(({ key, title, href, Icon }) => <Link href={href} key={key} scroll={href === "/admin" || href.startsWith("/admin?") ? false : undefined} aria-current={current === key ? "page" : undefined} prefetch={false}>
        <Icon size={17} aria-hidden="true" />{title}
      </Link>)}
    </div>,
  )}</nav>;
}

export function AdminFrame({ current, children, canSignOut = true }: { current: Section; children: React.ReactNode; canSignOut?: boolean }) {
  const active = sections.flatMap(({ links }) => [...links]).find(section => section.key === current);
  return <div className="af-admin af-admin-workspace">
    <a className="af-admin-skip" href="#organizer-main">Skip to content</a>
    <header className="af-admin-header"><div className="af-wrap">
      <Link href="/admin" aria-label="Organizer dashboard" className="af-admin-logo"><Wordmark /><span>Organizer workspace</span></Link>
      <div className="af-admin-top-actions">
        <Link href="/" className="af-admin-public" prefetch={false}>View site <ArrowUpRight size={15} aria-hidden="true" /></Link>
        {canSignOut && <form action={signOut}><button aria-label="Sign out" className="af-button af-button-small af-outline"><LogOut size={15} aria-hidden="true" /><span>Sign out</span></button></form>}
      </div>
    </div></header>
    <div className="af-wrap af-admin-layout">
      <aside className="af-admin-sidebar"><WorkspaceNavigation current={current} /></aside>
      <details className="af-admin-mobile-menu" key={current}>
        <summary aria-label={`Organizer menu, ${active?.title}`}><Menu size={18} aria-hidden="true" /><span>{active?.title}</span><ChevronDown size={16} aria-hidden="true" /></summary>
        <WorkspaceNavigation current={current} />
      </details>
      <main id="organizer-main" tabIndex={-1} className="af-admin-main">{children}</main>
    </div>
  </div>;
}

export function AdminHeading({ title, description, children }: { title: string; description?: string; children?: React.ReactNode }) {
  return <header className="af-admin-heading af-admin-page-heading"><div><h1>{title}</h1>{description && <p>{description}</p>}</div>{children}</header>;
}

export function AdminStatus({ children, tone = "neutral" }: { children: React.ReactNode; tone?: "neutral" | "positive" | "attention" | "info" | "negative" }) {
  return <span className="af-admin-tag af-admin-status" data-tone={tone}>{children}</span>;
}

export function AdminMetric({ label, children, icon, note, href, action }: {
  label: string; children: React.ReactNode; icon: React.ReactNode; note?: string; href?: string; action?: React.ReactNode;
}) {
  const content = <><div className="af-admin-metric-label"><span className="af-admin-metric-icon">{icon}</span><span>{label}</span>
    {href && <ArrowUpRight size={15} aria-hidden="true" />}</div><strong>{children}</strong>{note && <p>{note}</p>}</>;
  return href
    ? <Link href={href} className="af-panel af-admin-metric" prefetch={false}>{content}</Link>
    : <div className="af-panel af-admin-metric">{content}{action && <div className="mt-2">{action}</div>}</div>;
}

export function AdminError({ title, text }: { title: string; text?: string }) {
  return <LoadError compact title={title} text={text} />;
}
