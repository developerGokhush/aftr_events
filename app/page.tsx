/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { ArrowRight, ArrowUpRight, CalendarDays, Coffee, MapPin, Sparkles } from "lucide-react";
import { CafeTile, EmptyState, EventTile, PillarLinks, PublicShell } from "@/components/aftr/site";
import { LoadError } from "@/components/aftr/states";
import { getContent, getPublicEvents, getSite } from "@/lib/aftr-public";
import { money } from "@/lib/aftr-model";
import { getBrowseArea } from "@/lib/browse-area";
import { matchesArea } from "@/lib/aftr-location";

export const dynamic = "force-dynamic";

export default async function Home() {
  const [{ events: cityEvents, unavailable, inventoryUnavailable }, { settings, unavailable: settingsUnavailable }, { items: cityCafes, unavailable: cafesUnavailable }, area] =
    await Promise.all([getPublicEvents(), getSite(), getContent(["cafe"]), getBrowseArea()]);
  const events = cityEvents.filter(event => matchesArea(area, event.locality, event.venue, event.name));
  const cafes = cityCafes.filter(cafe => matchesArea(area, cafe.locality));
  const next = events.find(event => event.upcoming);

  return <PublicShell><main>
    <section className="af-wrap af-hero">
      <div className="af-hero-copy">
        <span className="af-kicker"><Sparkles size={15} /> Made for Hyderabad</span>
        <h1>{settings.heroFirst}<br /><span>{settings.heroAccent}</span></h1>
        <p>{settings.heroDescription}</p>
        <div className="af-actions"><Link href="/events" className="af-button af-black">Explore events <ArrowRight size={18} /></Link><Link href="/dine-in" className="af-button af-yellow">Find cafés <ArrowUpRight size={17} /></Link></div>
        <PillarLinks />
      </div>
      <div className="af-spotlight">
        <Link href={next ? `/events/${next.id}` : "/events"} className="af-spotlight-photo">
          <img src="/aftr/city-nights.jpg" alt="Concert crowd under a wash of stage lights" fetchPriority="high" />
          <div className="af-spotlight-top"><span><i /> THE AFTR CITY GUIDE</span><Sparkles size={24} /></div>
          <div className="af-photo-caption"><span>AFTR EXPERIENCES</span><strong>Go where the<br />city goes.</strong></div>
        </Link>
        <Link href={next ? `/events/${next.id}` : "/events"} className="af-spotlight-info">
          <div><span className="af-overline">{next ? `Next up in ${area || "Hyderabad"}` : `What's on in ${area || "Hyderabad"}`}</span><strong>{next?.name ?? "Explore AFTR experiences"}</strong>{next && <small><CalendarDays size={13} /> {next.date}{next.startingPrice != null && ` · From ${money(next.startingPrice)}`}</small>}</div>
          <span className="af-arrow-circle"><ArrowUpRight size={22} /></span>
        </Link>
      </div>
    </section>
    {settingsUnavailable && <div className="af-wrap mb-5"><LoadError compact title="Some homepage details couldn’t load" /></div>}
    <div className="af-city-strip"><div className="af-wrap"><span><MapPin size={16} /> Hyderabad, India</span><Sparkles size={16} /><span>Local events</span><Sparkles size={16} /><span>Independent cafés</span><Sparkles size={16} /><span>Creative culture</span></div></div>
    <section className="af-wrap af-section">
      <div className="af-section-head"><div><span className="af-kicker af-yellow">AFTR Experiences</span><h2>On the city calendar.</h2><p>Upcoming experiences and highlights from past AFTR events.</p></div><Link className="af-button af-outline" href="/events">View all events <ArrowUpRight size={17} /></Link></div>
      {inventoryUnavailable && events.some(event => event.upcoming) && <div className="mb-4"><LoadError compact title="Ticket availability couldn’t load" /></div>}
      {unavailable ? <LoadError title="The event calendar couldn’t load" /> :
        events.length ? <div className="af-grid">{events.slice(0, 3).map(event => <EventTile key={event.id} event={event} />)}</div> :
        <EmptyState title={area ? `No experiences in ${area} yet` : "New experiences are on the way"} text={area ? "See what’s on in other Hyderabad neighborhoods." : "Follow AFTR to catch the next announcement."} href={area ? "/events?area=all" : "/events"} label={area ? "Browse all Hyderabad" : "Explore events"} />}
    </section>
    <section className="af-dark-section"><div className="af-wrap af-section">
      <div className="af-section-head"><div><span className="af-kicker af-lime"><Coffee size={15} /> AFTR Dine-In</span><h2>Good coffee.<br /><em>Better company.</em></h2><p>Find independent cafés and discover offers from AFTR partners.</p></div><Link className="af-button af-yellow" href="/dine-in">Explore Dine-In <ArrowUpRight size={17} /></Link></div>
      {cafesUnavailable ? <LoadError title="Café listings couldn’t load" /> :
        cafes.length > 0 ? <div className="af-grid">{cafes.slice(0, 3).map(cafe => <CafeTile key={cafe.id} cafe={cafe} />)}</div> :
        <EmptyState title={area ? `No cafés in ${area} yet` : "Café listings are coming soon"} href={area ? "/dine-in?area=all" : "/offers"} label={area ? "Browse all Hyderabad" : "Browse café offers"} />}
    </div></section>
    <section className="af-wrap af-section af-home-bottom">
      <div className="af-feature-block af-yellow"><span className="af-overline">AFTR Marketing</span><h2>Make the city pay attention.</h2><p>Creative campaigns, content and event launches built for Hyderabad.</p><Link className="af-button af-black" href="/marketing">Explore our studio <ArrowUpRight size={17} /></Link></div>
      <div className="af-feature-block af-lime"><span className="af-overline">For organizers</span><h2>Bring your people together.</h2><p>Tell us what you’re planning. We’ll help you get your event in front of the right people.</p><Link className="af-button af-black" href="/host">Host an event <ArrowUpRight size={17} /></Link></div>
    </section>
  </main></PublicShell>;
}
