import Link from "next/link";
import { ArrowRight, ArrowUpRight, CalendarDays, MapPin, Pause, Play } from "lucide-react";
import { EmptyState, EventTile, PillarLinks, PublicShell } from "@/components/layout/site";
import { AboutPreview } from "@/components/about/about-preview";
import { CafeTile } from "@/components/dining/cafe-tile";
import { CityStripMotion } from "@/components/motion/city-strip-motion";
import { ScrollRule } from "@/components/motion/scroll-text";
import { MediaImage } from "@/components/ui/media-image";
import { MagneticLink } from "@/components/motion/magnetic-link";
import { RelayArrow, TraceOutline } from "@/components/motion/link-details";
import { LoadError } from "@/components/ui/states";
import { getContent, getPublicEvents, getSite } from "@/utils/public-content";
import { money } from "@/shared/aftr-model";
import { getBrowseArea } from "@/utils/location/browse-area";

export const dynamic = "force-dynamic";

const cityTopics = [
  "Hyderabad, India",
  "Local events",
  "Independent cafés",
  "Creative culture",
  "Live music",
  "Creative workshops",
  "Community meetups",
  "Café offers",
];

function CityStrip() {
  return <CityStripMotion>
    <input type="checkbox" id="af-city-pause" className="af-city-pause-input sr-only" />
    <label htmlFor="af-city-pause" className="af-city-pause">
      <span className="sr-only">Pause city strip scrolling</span>
      <Pause size={15} aria-hidden="true" />
      <Play size={15} aria-hidden="true" />
    </label>
    <div className="af-city-viewport">
      <div className="af-city-track">
        {[false, true].map(copy => <ul key={String(copy)} className="af-city-topics" role="list" aria-label={copy ? undefined : "Around Hyderabad"} aria-hidden={copy || undefined}>
          {cityTopics.map((topic, index) => <li key={topic}>
            <span>{index === 0 && <MapPin size={16} aria-hidden="true" />}{topic}</span>
          </li>)}
        </ul>)}
      </div>
    </div>
  </CityStripMotion>;
}

export default async function Home() {
  const browsingArea = getBrowseArea();
  const [area, { events, unavailable, inventoryUnavailable }, { settings, unavailable: settingsUnavailable }, { items: cafes, offers = [], unavailable: cafesUnavailable }] =
    await Promise.all([
      browsingArea, browsingArea.then(area => getPublicEvents({ area, limit: 3 })), getSite(),
      browsingArea.then(area => getContent(["cafe"], { area, limit: 3, view: "tiles", includeOffers: "1" })),
    ]);
  const next = events.find(event => event.upcoming);

  return <PublicShell><main>
    <section className="af-wrap af-hero">
      <div className="af-hero-copy">
        <h1 data-af-scroll-lines=""><span className="af-scroll-line">{settings.heroFirst}</span><br /><span className="af-hero-accent af-scroll-line">{settings.heroAccent}</span></h1>
        <p data-af-scroll="copy">{settings.heroDescription}</p>
        <div className="af-actions"><MagneticLink href="/events" className="af-button af-black">Explore events <ArrowRight size={18} aria-hidden="true" /></MagneticLink><Link href="/dine-in" className="af-button af-yellow">Find cafés</Link></div>
        <PillarLinks />
      </div>
      <div className="af-spotlight" data-af-scroll-frame="">
        <Link href={next ? `/events/${next.id}` : "/events"} className="af-spotlight-photo" data-af-cursor-area="" data-af-scroll-media="from-left">
          <span className="af-cursor-ring" aria-hidden="true" />
          <MediaImage src="/aftr/city-nights.jpg" alt="Concert crowd under a wash of stage lights" fill
            sizes="(max-width: 790px) 94vw, (max-width: 1328px) 48vw, 620px" loading="eager" fetchPriority="high" />
          <div className="af-photo-caption"><strong>Out in Hyderabad</strong></div>
        </Link>
        <Link href={next ? `/events/${next.id}` : "/events"} className="af-spotlight-info">
          <div><span className="af-overline">{next ? `Next up in ${area || "Hyderabad"}` : `What's on in ${area || "Hyderabad"}`}</span><strong>{next?.name ?? "Explore AFTR experiences"}</strong>{next && <small><CalendarDays size={13} /> {next.date}{next.startingPrice != null && ` · From ${money(next.startingPrice)}`}</small>}</div>
          <span className="af-arrow-circle" data-af-scroll-icon=""><ArrowUpRight size={22} /></span>
        </Link>
      </div>
    </section>
    {settingsUnavailable && <div className="af-wrap mb-5"><LoadError compact title="Some homepage details couldn’t load" /></div>}
    <CityStrip />
    <section className="af-wrap af-section">
      <div className="af-section-head"><div><h2 data-af-scroll="heading">On the city calendar.</h2><p data-af-scroll="copy">Upcoming experiences and highlights from past AFTR events.</p></div><Link className="af-button af-outline af-relay-link" data-af-scroll="cta" href="/events">View all events <RelayArrow /></Link></div>
      {inventoryUnavailable && events.some(event => event.upcoming) && <div className="mb-4"><LoadError compact title="Ticket availability couldn’t load" /></div>}
      {unavailable ? <LoadError title="The event calendar couldn’t load" /> :
        events.length ? <div className="af-grid" data-af-scroll-grid="">{events.slice(0, 3).map(event => <EventTile key={event.id} event={event} />)}</div> :
        <EmptyState title={area ? `No experiences in ${area} yet` : "New experiences are on the way"} text={area ? "See what’s on in other Hyderabad neighborhoods." : "Follow AFTR to catch the next announcement."} href={area ? "/events?area=all" : "/events"} label={area ? "Browse all Hyderabad" : "Explore events"} />}
    </section>
    <section className="af-dark-section" data-af-scroll-edge=""><ScrollRule /><div className="af-wrap af-section">
      <div className="af-section-head"><div><h2 data-af-scroll="heading">Independent cafés in Hyderabad</h2><p data-af-scroll="copy">Find independent cafés and discover offers from AFTR partners.</p></div><Link className="af-button af-yellow af-trace-link" href="/dine-in">Explore Dine-In <TraceOutline /></Link></div>
      {cafesUnavailable ? <LoadError title="Café listings couldn’t load" /> :
        cafes.length > 0 ? <div className="af-grid" data-af-scroll-grid="">{cafes.map(cafe => <CafeTile key={cafe.id} cafe={cafe} offers={offers.filter(offer => offer.cafe_id === cafe.id)} />)}</div> :
        <EmptyState title={area ? `No cafés in ${area} yet` : "Café listings are coming soon"} href={area ? "/dine-in?area=all" : "/offers"} label={area ? "Browse all Hyderabad" : "Browse café offers"} />}
    </div></section>
    <section className="af-wrap af-section af-home-bottom">
      <div className="af-feature-block" data-af-scroll-rule=""><h2 data-af-scroll="heading">Creative work for Hyderabad brands</h2><p data-af-scroll="copy">Creative campaigns, content and event launches built for Hyderabad.</p><Link className="af-button af-black" data-af-scroll="cta" href="/marketing">Explore our studio <ArrowUpRight size={17} /></Link></div>
      <div className="af-feature-block" data-af-scroll-rule=""><h2 data-af-scroll="heading">Host an event with AFTR</h2><p data-af-scroll="copy">Tell us what you’re planning. We’ll help you get your event in front of the right people.</p><Link className="af-button af-black" data-af-scroll="cta" href="/host">Host an event <ArrowUpRight size={17} /></Link></div>
    </section>
    <AboutPreview />
  </main></PublicShell>;
}
