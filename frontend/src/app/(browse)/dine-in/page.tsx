import Link from "next/link";
import { Suspense } from "react";
import { ArrowUpRight } from "lucide-react";
import { CafeDirectorySkeleton } from "@/components/ui/route-skeletons";
import { EmptyState } from "@/components/layout/site";
import { CafeTile } from "@/components/dining/cafe-tile";
import { CafeVibeFilter } from "@/components/dining/cafe-vibe-filter";
import { ContentSwap } from "@/components/motion/content-swap";
import { TabRail } from "@/components/motion/tab-rail";
import { DirectoryPagination } from "@/components/ui/directory-pagination";
import { LoadError } from "@/components/ui/states";
import { getContent } from "@/utils/public-content";
import { getBrowseArea } from "@/utils/location/browse-area";
import { browseArea } from "@/utils/location/areas";

import { publicPageMetadata } from "@/utils/site-metadata";

export const metadata = publicPageMetadata("Dine-In", "Explore independent cafés, neighborhood hangouts and partner offers in Hyderabad.");
export const dynamic = "force-dynamic";

const pageSize = 18;

async function CafeResults({ areaFilter, savedArea, partnershipHref, page, vibeFilter }: {
  areaFilter?: string; savedArea: string; partnershipHref: string; page: number; vibeFilter?: string;
}) {
  const { items: cafes, offers = [], unavailable, area, localities, total, vibe = "", vibes = [] } = await getContent(["cafe"], {
    area: savedArea, locality: areaFilter, limit: pageSize, page, view: "tiles", vibe: vibeFilter, includeOffers: "1",
  });
  function href(neighborhood?: string, number = 1) {
    const query = new URLSearchParams();
    if (neighborhood) query.set("area", neighborhood);
    if (vibe) query.set("vibe", vibe);
    if (number > 1) query.set("page", String(number));
    return query.size ? `/dine-in?${query}` : "/dine-in";
  }
  if (unavailable) return <LoadError title="The café guide couldn’t load" text="Try again to browse cafés and neighborhood hangouts." />;
  return <div>
    {(localities.length > 0 || vibes.length > 0) && <div className="af-cafe-filters">
      {localities.length > 0 && <TabRail className="af-filters" group="cafe-neighborhoods" label="Café neighborhoods">{["", ...localities].map(item =>
        <Link key={item || "all"} href={href(item || "all")} scroll={false} aria-current={area === item ? "page" : undefined}>{item || "All"}</Link>)}</TabRail>}
      {vibes.length > 0 && <CafeVibeFilter area={areaFilter} vibe={vibe} vibes={vibes} />}
    </div>}
    <div className="af-stream-content" key={JSON.stringify([areaFilter, savedArea, page, vibeFilter])}>
      {cafes.length ? <div className="af-grid af-cafe-grid" data-af-scroll-grid="">
        {cafes.map(cafe => <CafeTile cafe={cafe} key={cafe.id} offers={offers.filter(offer => offer.cafe_id === cafe.id)} directory />)}
      </div> :
        page > 1 ? <EmptyState title="No cafés on this page" href={href(areaFilter)} scroll={false} label="Back to the first page" /> :
        <EmptyState title={vibe ? "No cafés match these filters" : area ? `No cafés in ${area} yet` : "Café listings are coming soon"} text={vibe || area ? "Explore the full Hyderabad café guide." : "Run an independent café in Hyderabad? Tell us about your space."} href={vibe || area ? "/dine-in?area=all" : partnershipHref} scroll={vibe || area ? false : undefined} label={vibe || area ? "Browse all Hyderabad" : "Become a partner"} />}
      <DirectoryPagination page={page} pageSize={pageSize} total={total} href={number => href(areaFilter, number)} />
    </div>
  </div>;
}

export default async function DineIn({ searchParams }: { searchParams: Promise<{ area?: string; page?: string; vibe?: string }> }) {
  const [params, savedArea] = await Promise.all([searchParams, getBrowseArea()]);
  const areaFilter = browseArea(params.area);
  const vibeFilter = typeof params.vibe === "string" ? params.vibe.trim().slice(0, 120) : undefined;
  const page = /^\d{1,5}$/.test(params.page ?? "") ? Math.max(1, Number(params.page)) : 1;
  const partnershipParams = new URLSearchParams({ topic: "cafe" });
  if (areaFilter) partnershipParams.set("area", areaFilter);
  const partnershipHref = `/contact?${partnershipParams}`;
  return <main>
    <section className="af-wrap af-cafe-directory" id="directory-results">
      <div className="af-cafe-heading">
        <h1 data-af-scroll="heading">Curated Cafés Around Hyderabad</h1>
        <p data-af-scroll="copy">Discover coffee roasteries, rooftop bistros and bakehouses, and claim QR passes for offers from AFTR café partners.</p>
      </div>
      <ContentSwap><Suspense fallback={<CafeDirectorySkeleton />}>
        <CafeResults areaFilter={areaFilter} savedArea={savedArea} partnershipHref={partnershipHref} page={page} vibeFilter={vibeFilter} />
      </Suspense></ContentSwap>
      <nav className="af-cafe-directory-links" aria-label="More Dine-In options">
        <Link href="/offers" className="af-button af-outline" data-af-scroll="cta">All café offers <ArrowUpRight size={16} aria-hidden="true" /></Link>
        <Link href={partnershipHref} className="af-button af-outline" data-af-scroll="cta">List your café <ArrowUpRight size={16} aria-hidden="true" /></Link>
      </nav>
    </section>
  </main>;
}
