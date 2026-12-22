import Link from "next/link";
import Form from "next/form";
import { Suspense } from "react";
import { Search } from "lucide-react";
import { DirectorySkeleton } from "@/components/ui/route-skeletons";
import { EmptyState, EventTile, PageIntro } from "@/components/layout/site";
import { LoadError } from "@/components/ui/states";
import { categories } from "@/shared/aftr-model";
import { getPublicEvents } from "@/utils/public-content";
import { getBrowseArea } from "@/utils/location/browse-area";
import { ContentSwap } from "@/components/motion/content-swap";
import { TabRail } from "@/components/motion/tab-rail";
import { DirectoryPagination } from "@/components/ui/directory-pagination";

import { publicPageMetadata } from "@/utils/site-metadata";

export const metadata = publicPageMetadata("Experiences", "Find upcoming events and see highlights from past AFTR experiences across Hyderabad.");
export const dynamic = "force-dynamic";

const pageSize = 18;

async function EventResults({ area, query, category, past, page, href, change }: {
  area: string; query: string; category?: string; past: boolean; page: number; href: (page: number) => string; change: string;
}) {
  const { events, total, unavailable, inventoryUnavailable } = await getPublicEvents({
    area, q: query, category, view: past ? "past" : "upcoming", limit: pageSize, page,
  });
  if (unavailable) return <div className="af-stream-content" key={change}><LoadError title="Events couldn’t load" text="Try again to see what’s on in Hyderabad." /></div>;
  return <div className="af-stream-content" key={change}>
    <h2 className="af-result-label" data-af-scroll="quiet">{past ? "Past experiences" : "Upcoming experiences"}{area && ` in ${area}`} · {total}</h2>
    {!past && inventoryUnavailable && events.length > 0 && <div className="mb-4"><LoadError compact title="Ticket availability couldn’t load" text="You can still browse the events below." /></div>}
    {events.length ? <div data-af-scroll-grid="" className="af-grid">{events.map(event => <EventTile key={event.id} event={event} />)}</div> :
      page > 1 ? <EmptyState title="No events on this page" href={href(1)} scroll={false} label="Back to the first page" /> :
      <EmptyState title={query || category ? "No events match your filters" : area ? `No events in ${area} yet` : "Nothing on this list yet"} text="Browse events across Hyderabad or check back for new experiences." href={past ? "/events?view=past&area=all" : "/events?area=all"} scroll={false} label={query || category ? "Clear filters" : "Browse all Hyderabad"} />}
    <DirectoryPagination page={page} pageSize={pageSize} total={total} href={href} />
  </div>;
}

export default async function EventsPage({ searchParams }: { searchParams: Promise<{ q?: string; category?: string; view?: string; area?: string; page?: string }> }) {
  const [params, savedArea] = await Promise.all([searchParams, getBrowseArea()]);
  const area = params.area === "all" ? "" : savedArea;
  const query = typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
  const category = categories.find(item => item === params.category);
  const past = params.view === "past";
  const page = /^\d{1,5}$/.test(params.page ?? "") ? Math.max(1, Number(params.page)) : 1;
  const href = (options: { category?: string; past: boolean; page?: number }) => {
    const url = new URLSearchParams();
    if (query) url.set("q", query);
    if (options.category) url.set("category", options.category);
    if (options.past) url.set("view", "past");
    if (params.area === "all") url.set("area", "all");
    if (options.page && options.page > 1) url.set("page", String(options.page));
    return url.size ? `/events?${url}` : "/events";
  };

  return <main>
    <PageIntro title="Events and experiences in Hyderabad" text="From music and movement to hands-on workshops, discover what Hyderabad is getting together for." />
    <section className="af-wrap af-section af-directory" id="directory-results">
      <div className="af-directory-tools">
        <TabRail as="div" className="af-segments" label="Event schedule" group="event-schedule"><Link scroll={false} aria-current={!past ? "page" : undefined} href={href({ category, past: false })}>Upcoming</Link><Link scroll={false} aria-current={past ? "page" : undefined} href={href({ category, past: true })}>Past events</Link></TabRail>
        <Form action="/events" scroll={false} className="af-search" role="search" aria-label="Find events"><Search size={18} aria-hidden="true" /><input key={query} type="search" aria-label="Search events" name="q" placeholder="Search events or venues" defaultValue={query} />{category && <input type="hidden" name="category" value={category} />}{past && <input type="hidden" name="view" value="past" />}{params.area === "all" && <input type="hidden" name="area" value="all" />}<button type="submit">Search</button></Form>
      </div>
      <TabRail className="af-filters" group="event-categories" label="Event categories">{[undefined, ...categories].map(item => <Link key={item ?? "all"} scroll={false} aria-current={category === item ? "page" : undefined} href={href({ category: item, past })}>{item ?? "All events"}</Link>)}</TabRail>
      <ContentSwap><Suspense fallback={<DirectorySkeleton label="Loading event results" />}>
        <EventResults area={area} query={query} category={category} past={past} page={page} change={JSON.stringify([area, query, category, past, page])} href={page => href({ category, past, page })} />
      </Suspense></ContentSwap>
    </section>
  </main>;
}
