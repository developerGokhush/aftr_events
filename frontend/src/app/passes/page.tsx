import Link from "next/link";
import { Suspense } from "react";
import { ArrowLeft, ArrowRight, CalendarDays, Coffee, LifeBuoy, MapPin, Settings, ShoppingBag, Ticket, Utensils } from "lucide-react";
import { CustomerBanner } from "@/components/account/customer-banner";
import { CustomerSignIn } from "@/components/account/customer-sign-in";
import { ContentSwap } from "@/components/motion/content-swap";
import { TabRail } from "@/components/motion/tab-rail";
import { LoadingArea, SkeletonPasses } from "@/components/ui/skeleton";
import { DiningBookings } from "@/components/dining/dining-bookings";
import { EmptyState, PageIntro, PublicLoadError, PublicShell } from "@/components/layout/site";
import { LoadError } from "@/components/ui/states";
import { backendRead } from "@/utils/api";
import type { BookingPass, CafePass } from "@/shared/contracts/aftr-api";
import { getCustomerSession } from "@/utils/auth/customer-session";
import { customerReturnPath } from "@/shared/customer-paths";
import { getSite } from "@/utils/public-content";
import { SavedBookingCard } from "@/components/bookings/checkout-cart";

export const metadata = { title: "My Passes", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const pageSize = 24;

const sections = [
  { view: "events", heading: "Event tickets", label: "Events", href: "/passes", Icon: Ticket },
  { view: "offers", heading: "Café passes", label: "Café passes", href: "/passes?view=offers", Icon: Coffee },
  { view: "dining", heading: "Dining bookings", label: "Dining", href: "/passes?view=dining", Icon: Utensils },
  { view: "cart", heading: "Pending bookings", label: "Cart", href: "/passes?view=cart", Icon: ShoppingBag },
] as const;

function PassCard({ item }: { item: BookingPass | CafePass }) {
  const offer = "offer_title" in item;
  const title = offer ? item.offer_title : item.event_name || "AFTR event ticket";
  const status = offer ? (item.redeemed_at ? "Redeemed" : "Available") : (item.checked_in ? "Checked in" : "Booked");
  const venue = offer ? item.cafe_title : item.event_venue;
  const Icon = offer ? Coffee : Ticket;
  return <li><Link href={`/${offer ? "offers" : "bookings"}/${item.id}`} prefetch={false} className="af-pass-ticket" aria-label={`Open ${offer ? "pass" : "ticket"} for ${title}`}>
    <div className="af-pass-ticket-body">
      <div className="af-pass-ticket-meta"><span className="af-pass-kind"><span className={`af-icon-block ${offer ? "af-yellow" : "af-lime"}`}><Icon size={18} aria-hidden="true" /></span>{offer ? "Café offer" : "Event ticket"}</span><span className="af-status-pill" data-muted={status === "Redeemed"}>{status}</span></div>
      <h3>{title}</h3>
      <div className="af-pass-ticket-facts">
        {!offer && item.event_date && <span><CalendarDays size={15} aria-hidden="true" /> {item.event_date}</span>}
        {venue && <span><MapPin size={15} aria-hidden="true" /> {venue}</span>}
      </div>
    </div>
    <div className="af-pass-ticket-stub"><span>{offer ? "Open pass" : "Open ticket"}</span><ArrowRight size={18} aria-hidden="true" /></div>
  </Link></li>;
}

function PassPages({ view, page, hasMore }: { view: typeof sections[number]["view"]; page: number; hasMore: boolean }) {
  const href = (number: number) => `/passes?view=${view}&page=${number}`;
  if (page === 1 && !hasMore) return null;
  return <nav className="af-actions" aria-label="Pass pages">
    {page > 1 && <Link className="af-button af-outline af-button-small" href={href(page - 1)} scroll={false}><ArrowLeft size={15} /> Previous</Link>}
    {hasMore && <Link className="af-button af-outline af-button-small" href={href(page + 1)} scroll={false}>Next <ArrowRight size={15} /></Link>}
  </nav>;
}

async function CartResults({ page }: { page: number }) {
  const result = await backendRead("checkout-cart", { page }).catch(() => ({ items: [], unavailable: true }));
  if (result.unavailable) return <LoadError title="Your saved bookings couldn’t load" />;
  return <div className="af-stream-content" key={page}>
    {result.items.length ? <>
      <p className="af-pass-ticket-facts mb-4">We’ll check the latest prices and availability when you continue.</p>
      <ul className="af-pass-grid" data-af-scroll-grid="">{result.items.slice(0, pageSize).map(item => <SavedBookingCard key={`${item.eventId}:${item.attempt}`} item={item} />)}</ul>
    </> : <EmptyState title={page === 1 ? "Your cart is empty" : "No saved bookings on this page"}
      text="Pick event tickets to start a booking. Your progress is saved when you sign in." href="/events" label="Explore events" />}
    <PassPages view="cart" page={page} hasMore={result.items.length > pageSize} />
  </div>;
}

async function PassResults({ view, page }: { view: Exclude<typeof sections[number]["view"], "cart">; page: number }) {
  const offers = view === "offers";
  const dining = view === "dining";
  const [result, { settings, unavailable: contactUnavailable }] = await Promise.all([
    backendRead("passes", { view, page }).catch(() => ({ data: null, error: true })),
    getSite(),
  ]);
  const entries = (result.data ?? []).filter(item => "checked_in" in item || "offer_title" in item);
  const reservations = (result.data ?? []).filter(item => "starts_at" in item);
  const hasMore = (dining ? reservations : entries).length > pageSize;
  return <div className="af-stream-content" key={page}>
      {result.error ? <LoadError title={dining ? "Your dining bookings couldn’t load" : "Your passes couldn’t load"} /> : dining ?
        reservations.length ? <DiningBookings bookings={reservations.slice(0, pageSize)} /> :
          <EmptyState title={page > 1 ? "No bookings on this page" : "No dining bookings yet"} text="Choose a venue in Dine-In to request a table." href="/dine-in" label="Find a venue" /> : entries.length > 0 ? <ul className="af-pass-grid" data-af-scroll-grid="">
        {entries.slice(0, pageSize).map(item => <PassCard key={item.id} item={item} />)}
      </ul> : <EmptyState title={page > 1 ? "No passes on this page" : offers ? "No café offer passes yet" : "No event tickets yet"}
        text={offers ? "Claim a café offer while signed in to keep it here." : "Tickets booked with this email appear here."}
        href={offers ? "/offers" : "/events"} label={offers ? "Browse café offers" : "Explore events"} />}
      {!result.error && <PassPages view={view} page={page} hasMore={hasMore} />}
      <div className="af-pass-support"><LifeBuoy size={19} aria-hidden="true" /><p>{dining ? "Need help with a reservation?" : "Missing a pass? Check that you signed in with your booking email."}</p>
        <a href={contactUnavailable ? "/contact" : `mailto:${settings.contactEmail}`}>Contact AFTR <ArrowRight size={15} /></a>
      </div>
  </div>;
}

export default async function Passes({ searchParams }: { searchParams: Promise<{ next?: string; view?: string; page?: string }> }) {
  const [{ customer: user, unavailable }, params] = await Promise.all([getCustomerSession(), searchParams]);
  if (unavailable) return <PublicLoadError title="Your sign-in status couldn’t load" text="Try again to see your passes." />;
  const view = params.view === "offers" || params.view === "dining" || params.view === "cart" ? params.view : "events";
  const selected = sections.find(section => section.view === view)!;

  if (!user) {
    return <PublicShell><main>
      <PageIntro eyebrow="AFTR Account" title="Sign in" text="Use the email you booked with. We’ll send you a one-time code." />
      <div className="af-wrap af-section af-customer-login">
        <CustomerSignIn next={customerReturnPath(params.next ?? selected.href)} />
        <section className="af-panel">
          <h2>Find your passes</h2>
          <p>Your event tickets appear automatically when you sign in with the email you used at checkout.</p>
          <p>Café offers you claim while signed in appear in your account. To save an older offer, open its pass link and add it to My Passes.</p>
        </section>
      </div>
    </main></PublicShell>;
  }

  const page = /^\d{1,5}$/.test(params.page ?? "") ? Math.max(1, Number(params.page)) : 1;
  return <PublicShell><main>
    <CustomerBanner title="My Passes" text="Your event tickets, café passes and dining bookings." icon={<Ticket />}>
      <Link href="/account" className="af-button af-lime af-button-small"><Settings size={16} /> Account settings <ArrowRight size={15} /></Link>
    </CustomerBanner>
    <section className="af-wrap af-customer-content af-passes-content" aria-labelledby="passes-section-title">
      <TabRail className="af-passes-nav" label="Your bookings and passes" group="pass-types">
        {sections.map(({ view: type, href, label, Icon }) => <Link key={type} href={href} scroll={false} aria-current={view === type ? "page" : undefined}><Icon size={17} aria-hidden="true" /><span>{label}</span></Link>)}
      </TabRail>
      <h2 id="passes-section-title" className="af-passes-heading" data-af-scroll="quiet">{selected.heading}</h2>
      <ContentSwap><Suspense fallback={<LoadingArea label={view === "cart" ? "Loading pending bookings" : view === "dining" ? "Loading your dining bookings" : "Loading your passes"}><SkeletonPasses dining={view === "dining"} /></LoadingArea>}>
        {view === "cart" ? <CartResults page={page} /> : <PassResults key={view} view={view} page={page} />}
      </Suspense></ContentSwap>
    </section>
  </main></PublicShell>;
}
