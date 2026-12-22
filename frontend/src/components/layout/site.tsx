import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { ArrowUpRight, CalendarDays, Camera, Coffee, MapPin, Megaphone, Ticket } from "lucide-react";
import { defaultSite, money, publicUrl } from "@/shared/aftr-model";
import { getSite, type PublicEvent } from "@/utils/public-content";
import { getBrowseArea } from "@/utils/location/browse-area";
import { getVerifiedCustomer } from "@/utils/auth/customer-session";
import { HeaderActions } from "@/components/layout/header-actions";
import { HeaderNavigation } from "@/components/layout/header-navigation";
import { RollLabel } from "@/components/motion/link-details";
import { StickyHeader } from "@/components/layout/sticky-header";
import { Wordmark } from "@/components/layout/wordmark";
import { CustomerSignInLink } from "@/components/account/customer-sign-in";
import { Skeleton } from "@/components/ui/skeleton";
import { LoadError } from "@/components/ui/states";
import { cardSizes, MediaImage } from "@/components/ui/media-image";

export { EmptyState } from "@/components/ui/states";

const links = [
  ["/events", "Experiences"],
  ["/dine-in", "Dine-In"],
  ["/marketing", "Marketing"],
  ["/about", "About"],
] as const;

async function SiteHeaderControls() {
  const [customer, area] = await Promise.all([getVerifiedCustomer(), getBrowseArea()]);
  return <HeaderActions email={customer?.email} area={area} />;
}

function HeaderControlsSkeleton() {
  return <div className="af-header-controls af-sk-header" aria-hidden="true">
    <Skeleton className="af-sk-pill af-sk-header-location" />
    <Skeleton className="af-sk-pill af-sk-header-access" />
  </div>;
}

export function SiteHeader({ loading = false }: { loading?: boolean }) {
  return <>
    <nav aria-label="City calendar">
      <Link href="/events" className="af-header-announcement"><RollLabel>What’s on in Hyderabad</RollLabel></Link>
    </nav>
    <StickyHeader>
      <div className="af-wrap af-header-inner">
        <Link href="/" className="af-brand" aria-label="AFTR Hyderabad home"><Wordmark /></Link>
        <HeaderNavigation links={links}>
          {loading ? <HeaderControlsSkeleton /> : <Suspense fallback={<HeaderControlsSkeleton />}><SiteHeaderControls /></Suspense>}
        </HeaderNavigation>
      </div>
    </StickyHeader>
  </>;
}

async function FooterAccountLink() {
  const customer = await getVerifiedCustomer();
  return customer ? <Link href="/passes" prefetch={false}>My Passes</Link> : <CustomerSignInLink>Sign in</CustomerSignInLink>;
}

async function FooterInstagram() {
  await connection();
  const { settings } = await getSite();
  return <a className="af-social" href={publicUrl(settings.instagram)} target="_blank" rel="noreferrer" aria-label="AFTR on Instagram" data-af-scroll="cta"><Camera size={21} /></a>;
}

export function SiteFooter({ loading = false }: { loading?: boolean }) {
  const account = <Skeleton width={66} height={16} />;
  const social = <Skeleton width={41} height={41} className="af-sk-pill" />;
  return <footer className="af-footer"><div className="af-wrap">
    <div className="af-footer-main">
      <div><Link href="/" aria-label="AFTR Hyderabad home"><Wordmark /></Link><p data-af-scroll="copy">Hyderabad, in good company.</p></div>
      <div className="af-footer-links"><b>Explore</b>{links.map(([href, label]) => <Link key={href} href={href}>{label}</Link>)}<Link href="/offers">Café offers</Link></div>
      <div className="af-footer-links"><b>Get involved</b><Link href="/host">Host an event</Link><Link href="/contact">Contact</Link>{loading ? account : <Suspense fallback={account}><FooterAccountLink /></Suspense>}</div>
      {loading ? social : <Suspense fallback={social}><FooterInstagram /></Suspense>}
    </div>
    <div className="af-footer-base" data-af-scroll-rule=""><span>© {new Date().getFullYear()} AFTR.HYD</span><Link href="/terms">Terms</Link><Link href="/cancellation-policy">Cancellation policy</Link></div>
  </div></footer>;
}

export function PublicShell({ children, loading }: { children: React.ReactNode; loading?: boolean }) {
  return <div className="af-site">
    <a href="#af-main-content" className="af-skip-link">Skip to main content</a>
    <SiteHeader loading={loading} />
    <div id="af-main-content" tabIndex={-1}>
      {children}
    </div>
    <SiteFooter loading={loading} />
  </div>;
}

export function PublicLoadingContent({ children, className }: { children: React.ReactNode; className?: string }) {
  return <>
    <main className={className} data-af-route-loading="">{children}</main>
    <main className="af-static-browse">
      <PageIntro title={`${defaultSite.heroFirst} ${defaultSite.heroAccent}`} text="Explore Hyderabad’s events, cafés and AFTR’s creative studio.">
        <nav className="af-actions" aria-label="Explore AFTR">
          <Link className="af-button af-black" href="/events">Explore events</Link>
          <Link className="af-button af-yellow" href="/dine-in">Find cafés</Link>
          <Link className="af-button af-outline" href="/marketing">Marketing</Link>
        </nav>
        <p>Enable JavaScript to view live listings and use booking tools.</p>
      </PageIntro>
    </main>
  </>;
}

export function PageIntro({ eyebrow, title, text, children }: { eyebrow?: string; title: string; text: string; children?: React.ReactNode }) {
  return <section className="af-intro"><div className="af-wrap">{eyebrow && <span className="af-overline" data-af-scroll="quiet">{eyebrow}</span>}<h1 data-af-scroll="heading">{title}</h1><p data-af-scroll="copy">{text}</p>{children}</div></section>;
}

export const pillars = [
  { href: "/events", title: "AFTR Experiences", caption: "Find something to do", Icon: Ticket, tone: "lime" },
  { href: "/dine-in", title: "AFTR Dine-In", caption: "Find your next café", Icon: Coffee, tone: "yellow" },
  { href: "/marketing", title: "AFTR Marketing", caption: "Plan a campaign", Icon: Megaphone, tone: "lilac" },
];

export function PillarLinks() {
  return <nav aria-label="Explore AFTR" className="af-pillars">{pillars.map(({ href, title, caption, Icon, tone }) =>
    <Link href={href} key={href} className="af-pillar" data-af-scroll-rule=""><span className={`af-icon-block af-${tone}`} data-af-scroll-icon=""><Icon size={21} /></span><span><b>{title}</b><small>{caption}</small></span></Link>
  )}</nav>;
}

export function EventTile({ event }: { event: PublicEvent }) {
  return <Link href={`/events/${event.id}`} className="af-card af-event-tile" data-af-shared-image="">
    <div className="af-card-image" data-af-scroll-media="from-bottom"><MediaImage src={event.image} alt="" fill sizes={cardSizes} /><span className="af-badge" data-af-scroll="quiet">{event.category}</span>{!event.upcoming && <span className="af-card-status">Past event</span>}</div>
    <div className="af-card-body">
      <div className="af-meta"><span><CalendarDays size={14} /> {event.date || "Date to come"}</span></div>
      <h3>{event.name}</h3>
      {event.venue && <p className="af-place"><MapPin size={14} /> {event.venue}</p>}
    </div>
    <div className="af-card-foot"><span>{event.availability === "sold_out" ? "Sold out" : event.upcoming && event.startingPrice != null ? `From ${money(event.startingPrice)}` : "Event details"}</span><span className="af-arrow-circle"><ArrowUpRight size={17} /></span></div>
  </Link>;
}

export function PublicLoadError(props: { title: string; text?: string; href?: string; label?: string; back?: boolean }) {
  return <PublicShell><main className="af-wrap af-section"><LoadError {...props} heading="h1" reload /></main></PublicShell>;
}
