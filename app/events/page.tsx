import Link from "next/link";
import { Suspense } from "react";
import { Search } from "lucide-react";
import { DirectorySkeleton } from "@/components/aftr/route-skeletons";
import { EmptyState, EventTile, PageIntro, PublicShell } from "@/components/aftr/site";
import { LoadError } from "@/components/aftr/states";
import { categories } from "@/lib/aftr-model";
import { getPublicEvents } from "@/lib/aftr-public";
import { matchesArea } from "@/lib/aftr-location";
import { getBrowseArea } from "@/lib/browse-area";

export const metadata = { title: "Experiences" };
export const dynamic = "force-dynamic";

async function EventResults({ area, query, category, past }: { area: string; query: string; category?: string; past: boolean }) {
  const { events, unavailable, inventoryUnavailable } = await getPublicEvents();
  if (unavailable) return <LoadError title="Events couldn’t load" text="Try again to see what’s on in Hyderabad." />;
  const filtered = events.filter(event => event.upcoming !== past && (!category || event.category === category) && matchesArea(area, event.locality, event.venue, event.name) &&
    [event.name, event.venue, event.locality, event.category].join(" ").toLowerCase().includes(query.toLowerCase()));
  return <>
    <h2 className="af-result-label">{past ? "Past experiences" : "Upcoming experiences"}{area && ` in ${area}`} · {filtered.length}</h2>
    {!past && inventoryUnavailable && filtered.length > 0 && <div className="mb-4"><LoadError compact title="Ticket availability couldn’t load" text="You can still browse the events below." /></div>}
    {filtered.length ? <div className="af-grid">{filtered.map(event => <EventTile key={event.id} event={event} />)}</div> :
      <EmptyState title={query || category ? "No events match your filters" : area ? `No events in ${area} yet` : "Nothing on this list yet"} text="Browse events across Hyderabad or check back for new experiences." href={past ? "/events?view=past&area=all" : "/events?area=all"} label={query || category ? "Clear filters" : "Browse all Hyderabad"} />}
  </>;
}

export default async function EventsPage({ searchParams }: { searchParams: Promise<{ q?: string; category?: string; view?: string; area?: string }> }) {
  const [params, savedArea] = await Promise.all([searchParams, getBrowseArea()]);
  const area = params.area === "all" ? "" : savedArea;
  const query = typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
  const category = categories.find(item => item === params.category);
  const past = params.view === "past";
  const href = (options: { category?: string; past: boolean }) => {
    const url = new URLSearchParams();
    if (query) url.set("q", query);
    if (options.category) url.set("category", options.category);
    if (options.past) url.set("view", "past");
    if (params.area === "all") url.set("area", "all");
    return url.size ? `/events?${url}` : "/events";
  };

  return <PublicShell><main>
    <PageIntro eyebrow="AFTR Experiences" title="Find your next plan." text="From music and movement to hands-on workshops, discover what Hyderabad is getting together for." />
    <section className="af-wrap af-section af-directory">
      <div className="af-directory-tools">
        <div className="af-segments" aria-label="Event schedule"><Link aria-current={!past ? "page" : undefined} href={href({ category, past: false })}>Upcoming</Link><Link aria-current={past ? "page" : undefined} href={href({ category, past: true })}>Past events</Link></div>
        <form action="/events" className="af-search"><Search size={18} /><input aria-label="Search events" name="q" placeholder="Search events or venues" defaultValue={query} />{category && <input type="hidden" name="category" value={category} />}{past && <input type="hidden" name="view" value="past" />}{params.area === "all" && <input type="hidden" name="area" value="all" />}<button type="submit">Search</button></form>
      </div>
      <div className="af-filters" aria-label="Event categories">{[undefined, ...categories].map(item => <Link key={item ?? "all"} aria-current={category === item ? "page" : undefined} href={href({ category: item, past })}>{item ?? "All events"}</Link>)}</div>
      <Suspense key={JSON.stringify([area, query, category, past])} fallback={<DirectorySkeleton label="Loading event results" />}>
        <EventResults area={area} query={query} category={category} past={past} />
      </Suspense>
    </section>
  </main></PublicShell>;
}
