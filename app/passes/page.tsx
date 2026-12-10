import Link from "next/link";
import { Suspense } from "react";
import { ArrowLeft, ArrowRight, CalendarDays, Coffee, LifeBuoy, MapPin, Settings, Ticket, Utensils } from "lucide-react";
import { CustomerBanner } from "@/components/aftr/customer-banner";
import { CustomerSignIn } from "@/components/aftr/customer-sign-in";
import { LoadingArea, SkeletonPasses } from "@/components/aftr/skeleton";
import { DiningBookings } from "@/components/aftr/dining-bookings";
import { EmptyState, PageIntro, PublicLoadError, PublicShell } from "@/components/aftr/site";
import { LoadError } from "@/components/aftr/states";
import { aftrDb } from "@/lib/aftr-db";
import { diningColumns, type DiningReservation } from "@/lib/aftr-dining";
import { getCustomerSession } from "@/lib/customer-auth";
import { customerReturnPath } from "@/lib/customer-paths";
import { getSite } from "@/lib/aftr-public";

export const metadata = { title: "My Passes", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const pageSize = 24;
type BookingPass = { id: string; event_name: string | null; event_date: string | null; event_venue: string | null; checked_in: boolean };
type CafePass = { id: string; created_at: string; offer_title: string; cafe_title: string; redeemed_at: string | null };

const sections = [
  { view: "events", heading: "Event tickets", label: "Events", href: "/passes", Icon: Ticket },
  { view: "offers", heading: "Café passes", label: "Café passes", href: "/passes?view=offers", Icon: Coffee },
  { view: "dining", heading: "Dining bookings", label: "Dining", href: "/passes?view=dining", Icon: Utensils },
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

async function PassResults({ view, page, customerId }: { view: typeof sections[number]["view"]; page: number; customerId: string }) {
  const offers = view === "offers";
  const dining = view === "dining";
  const db = aftrDb();
  const passQuery = dining ? db.from("aftr_dining_reservations").select(diningColumns).eq("customer_id", customerId) :
    offers ? db.from("aftr_offer_claims").select("id,created_at,offer_title,cafe_title,redeemed_at").eq("customer_id", customerId) :
    db.rpc("aftr_account_bookings", { target_id: customerId });
  const [result, { settings, unavailable: contactUnavailable }] = await Promise.all([
    passQuery.order("created_at", { ascending: false }).order("id").range((page - 1) * pageSize, page * pageSize),
    getSite(),
  ]);
  const href = (number: number) => `/passes?view=${view}&page=${number}`;
  const entries = (result.data ?? []) as (BookingPass | CafePass)[];
  return <>
      {result.error ? <LoadError title={dining ? "Your dining bookings couldn’t load" : "Your passes couldn’t load"} /> : dining ?
        result.data?.length ? <DiningBookings bookings={result.data.slice(0, pageSize) as DiningReservation[]} /> :
          <EmptyState title={page > 1 ? "No bookings on this page" : "No dining bookings yet"} text="Choose a venue in Dine-In to request a table." href="/dine-in" label="Find a venue" /> : entries.length > 0 ? <ul className="af-pass-grid">
        {entries.slice(0, pageSize).map(item => <PassCard key={item.id} item={item} />)}
      </ul> : <EmptyState title={page > 1 ? "No passes on this page" : offers ? "No café offer passes yet" : "No event tickets yet"}
        text={offers ? "Claim a café offer while signed in to keep it here." : "Tickets booked with this email appear here."}
        href={offers ? "/offers" : "/events"} label={offers ? "Browse café offers" : "Explore events"} />}
      {!result.error && (page > 1 || entries.length > pageSize) && <nav className="af-actions" aria-label="Pass pages">
        {page > 1 && <Link className="af-button af-outline af-button-small" href={href(page - 1)}><ArrowLeft size={15} /> Previous</Link>}
        {entries.length > pageSize && <Link className="af-button af-outline af-button-small" href={href(page + 1)}>Next <ArrowRight size={15} /></Link>}
      </nav>}
      <div className="af-pass-support"><LifeBuoy size={19} aria-hidden="true" /><p>{dining ? "Need help with a reservation?" : "Missing a pass? Check that you signed in with your booking email."}</p>
        <a href={contactUnavailable ? "/contact" : `mailto:${settings.contactEmail}`}>Contact AFTR <ArrowRight size={15} /></a>
      </div>
  </>;
}

export default async function Passes({ searchParams }: { searchParams: Promise<{ next?: string; view?: string; page?: string }> }) {
  const [{ customer: user, unavailable }, params] = await Promise.all([getCustomerSession(), searchParams]);
  if (unavailable) return <PublicLoadError title="Your sign-in status couldn’t load" text="Try again to see your passes." />;
  const view = params.view === "offers" || params.view === "dining" ? params.view : "events";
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
      <nav className="af-passes-nav" aria-label="Your bookings and passes">
        {sections.map(({ view: type, href, label, Icon }) => <Link key={type} href={href} aria-current={view === type ? "page" : undefined}><Icon size={17} aria-hidden="true" /><span>{label}</span></Link>)}
      </nav>
      <h2 id="passes-section-title" className="af-passes-heading">{selected.heading}</h2>
      <Suspense key={`${view}:${page}`} fallback={<LoadingArea label={view === "dining" ? "Loading your dining bookings" : "Loading your passes"}><SkeletonPasses dining={view === "dining"} /></LoadingArea>}>
        <PassResults view={view} page={page} customerId={user.id} />
      </Suspense>
    </section>
  </main></PublicShell>;
}
