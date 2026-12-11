/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { ArrowUpRight, CalendarDays, Camera, Coffee, MapPin, Menu, Sparkles, Ticket } from "lucide-react";
import { money, publicUrl } from "@/lib/aftr-model";
import { getSite, type PublicEvent, type SiteItem } from "@/lib/aftr-public";
import { getBrowseArea } from "@/lib/browse-area";
import { getVerifiedCustomer } from "@/lib/customer-auth";
import { HeaderActions } from "./header-actions";
import { CustomerSignInLink } from "./customer-sign-in";
import { Skeleton } from "./skeleton";
import { LoadError } from "./states";

export { EmptyState } from "./states";

const links = [
  ["/events", "Experiences"],
  ["/dine-in", "Dine-In"],
  ["/marketing", "Marketing"],
  ["/about", "About"],
] as const;

export function Wordmark() {
  return <span className="af-wordmark">AFTR<span>.</span><small>HYD</small></span>;
}

async function SiteHeaderControls() {
  const [customer, area] = await Promise.all([getVerifiedCustomer(), getBrowseArea()]);
  return <HeaderActions email={customer?.email} area={area} />;
}

function HeaderControlsSkeleton() {
  return <div className="af-header-controls af-sk-header">
    <Skeleton height={19} className="af-sk-header-location" />
    <Skeleton width={65} height={35} className="af-sk-pill" />
  </div>;
}

export function SiteHeader({ loading = false }: { loading?: boolean }) {
  return <header className="af-header"><div className="af-wrap af-header-inner">
    <Link href="/" className="af-brand" aria-label="AFTR Hyderabad home"><Wordmark /></Link>
    <nav className="af-primary-nav" aria-label="Main navigation">{links.map(([href, label]) => <Link key={href} href={href}>{label}</Link>)}</nav>
    <div className="af-header-actions">
      {loading ? <HeaderControlsSkeleton /> : <Suspense fallback={<HeaderControlsSkeleton />}><SiteHeaderControls /></Suspense>}
      <details className="af-mobile-nav"><summary aria-label="Open navigation"><Menu size={22} /></summary>
        <nav aria-label="Mobile navigation">{links.map(([href, label]) => <Link key={href} href={href}>{label}</Link>)}<Link href="/host">Host an event</Link></nav>
      </details>
    </div>
  </div></header>;
}

async function FooterAccountLink() {
  const customer = await getVerifiedCustomer();
  return customer ? <Link href="/passes" prefetch={false}>My Passes</Link> : <CustomerSignInLink>Sign in</CustomerSignInLink>;
}

async function FooterInstagram() {
  await connection();
  const { settings } = await getSite();
  return <a className="af-social" href={publicUrl(settings.instagram)} target="_blank" rel="noreferrer" aria-label="AFTR on Instagram"><Camera size={21} /></a>;
}

export function SiteFooter({ loading = false }: { loading?: boolean }) {
  const account = <Skeleton width={66} height={16} />;
  const social = <Skeleton width={41} height={41} className="af-sk-pill" />;
  return <footer className="af-footer"><div className="af-wrap">
    <div className="af-footer-main">
      <div><Link href="/" aria-label="AFTR Hyderabad home"><Wordmark /></Link><p>Hyderabad, in good company.</p></div>
      <div className="af-footer-links"><b>Explore</b>{links.map(([href, label]) => <Link key={href} href={href}>{label}</Link>)}<Link href="/offers">Café offers</Link></div>
      <div className="af-footer-links"><b>Get involved</b><Link href="/host">Host an event</Link><Link href="/contact">Contact</Link>{loading ? account : <Suspense fallback={account}><FooterAccountLink /></Suspense>}<Link href="/admin">Organizer login</Link></div>
      {loading ? social : <Suspense fallback={social}><FooterInstagram /></Suspense>}
    </div>
    <div className="af-footer-base"><span>© {new Date().getFullYear()} AFTR.HYD</span><Link href="/terms">Terms</Link><Link href="/cancellation-policy">Cancellation policy</Link></div>
  </div></footer>;
}

export function PublicShell({ children, loading }: { children: React.ReactNode; loading?: boolean }) {
  return <div className="af-site"><SiteHeader loading={loading} />{children}<SiteFooter loading={loading} /></div>;
}

export function PageIntro({ eyebrow, title, text, children }: { eyebrow: string; title: string; text: string; children?: React.ReactNode }) {
  return <section className="af-intro"><div className="af-wrap"><span className="af-kicker"><Sparkles size={14} /> {eyebrow}</span><h1>{title}</h1><p>{text}</p>{children}</div></section>;
}

export const pillars = [
  { href: "/events", title: "AFTR Experiences", caption: "Find something to do", Icon: Ticket, tone: "lime" },
  { href: "/dine-in", title: "AFTR Dine-In", caption: "Find your next café", Icon: Coffee, tone: "yellow" },
  { href: "/marketing", title: "AFTR Marketing", caption: "Build with us", Icon: Sparkles, tone: "lilac" },
];

export function PillarLinks() {
  return <div className="af-pillars">{pillars.map(({ href, title, caption, Icon, tone }) =>
    <Link href={href} key={href} className="af-pillar"><span className={`af-icon-block af-${tone}`}><Icon size={21} /></span><span><b>{title}</b><small>{caption}</small></span><ArrowUpRight size={17} className="af-pillar-arrow" /></Link>
  )}</div>;
}

export function EventTile({ event }: { event: PublicEvent }) {
  return <Link href={`/events/${event.id}`} className="af-card af-event-tile">
    <div className="af-card-image"><img src={event.image} alt="" loading="lazy" /><span className="af-badge">{event.category}</span>{!event.upcoming && <span className="af-card-status">Past event</span>}</div>
    <div className="af-card-body">
      <div className="af-meta"><span><CalendarDays size={14} /> {event.date || "Date to come"}</span></div>
      <h3>{event.name}</h3>
      {event.venue && <p className="af-place"><MapPin size={14} /> {event.venue}</p>}
    </div>
    <div className="af-card-foot"><span>{event.availability === "sold_out" ? "Sold out" : event.upcoming && event.startingPrice != null ? `From ${money(event.startingPrice)}` : "Event details"}</span><span className="af-arrow-circle"><ArrowUpRight size={17} /></span></div>
  </Link>;
}

export function CafeTile({ cafe }: { cafe: SiteItem }) {
  return <Link href={`/dine-in/${cafe.slug}`} className="af-card af-cafe-tile">
    <div className="af-card-image"><img src={publicUrl(cafe.image_url) || "/aftr/coffee.jpg"} alt="" loading="lazy" />{cafe.label && <span className="af-badge">{cafe.label}</span>}</div>
    <div className="af-card-body"><h3>{cafe.title}</h3>{cafe.locality && <p className="af-place"><MapPin size={14} /> {cafe.locality}</p>}<p>{cafe.description}</p></div>
    <div className="af-card-foot"><span>Explore café</span><span className="af-arrow-circle"><ArrowUpRight size={17} /></span></div>
  </Link>;
}

export function PublicLoadError(props: { title: string; text?: string; href?: string; label?: string }) {
  return <PublicShell><main className="af-wrap af-section"><LoadError {...props} heading="h1" reload /></main></PublicShell>;
}
