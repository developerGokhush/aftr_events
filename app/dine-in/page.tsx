/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { Suspense } from "react";
import { ArrowUpRight, Coffee } from "lucide-react";
import { DirectorySkeleton } from "@/components/aftr/route-skeletons";
import { CafeTile, EmptyState, PublicShell } from "@/components/aftr/site";
import { LoadError } from "@/components/aftr/states";
import { getContent } from "@/lib/aftr-public";
import { matchesArea } from "@/lib/aftr-location";
import { getBrowseArea } from "@/lib/browse-area";

export const metadata = { title: "Dine-In" };
export const dynamic = "force-dynamic";

async function CafeResults({ areaFilter, savedArea }: { areaFilter?: string; savedArea: string }) {
  const { items, unavailable } = await getContent(["cafe"]);
  if (unavailable) return <LoadError title="The café guide couldn’t load" text="Try again to browse cafés and neighborhood hangouts." />;
  const areas = [...new Set(items.map(item => item.locality).filter(Boolean))].sort();
  const selectedArea = areas.find(item => item === areaFilter);
  const area = areaFilter === "all" ? "" : selectedArea ?? savedArea;
  const cafes = items.filter(cafe => selectedArea ? cafe.locality === selectedArea : matchesArea(area, cafe.locality));
  return <>
    {areas.length > 0 && <div className="af-filters mb-5" aria-label="Café neighborhoods">{["", ...areas].map(item => <Link key={item || "all"} href={`/dine-in?area=${encodeURIComponent(item || "all")}`} aria-current={area === item ? "page" : undefined}>{item || "All neighborhoods"}</Link>)}</div>}
    {cafes.length ? <div className="af-grid">{cafes.map(cafe => <CafeTile cafe={cafe} key={cafe.id} />)}</div> :
      <EmptyState title={area ? `No cafés in ${area} yet` : "Café listings are coming soon"} text={area ? "Check the guide for cafés in other neighborhoods." : "Run an independent café in Hyderabad? Tell us about your space."} href={area ? "/dine-in?area=all" : "/contact?topic=cafe"} label={area ? "Browse all Hyderabad" : "Become a partner"} />}
  </>;
}

export default async function DineIn({ searchParams }: { searchParams: Promise<{ area?: string }> }) {
  const [params, savedArea] = await Promise.all([searchParams, getBrowseArea()]);
  return <PublicShell><main>
    <section className="af-dark-section"><div className="af-wrap af-section af-split af-dine-hero">
      <div className="af-section-head"><div><span className="af-kicker af-lime"><Coffee size={15} /> AFTR Dine-In</span><h1 className="af-dine-title">Take it <em>slow.</em></h1><p>Discover Hyderabad’s independent cafés, neighborhood hangouts and partner offers.</p><div className="af-actions"><Link href="/offers" className="af-button af-yellow">Browse café offers <ArrowUpRight size={17} /></Link></div></div></div>
      <img className="af-photo-panel" src="/aftr/coffee.jpg" alt="Freshly brewed coffee in ceramic cups" />
    </div></section>
    <section className="af-wrap af-section">
      <div className="af-section-head"><div><h2>The café guide.</h2></div><Link href="/contact?topic=cafe" className="af-button af-outline">List your café <ArrowUpRight size={16} /></Link></div>
      <Suspense key={JSON.stringify([params.area, savedArea])} fallback={<DirectorySkeleton label="Loading cafés" />}>
        <CafeResults areaFilter={params.area} savedArea={savedArea} />
      </Suspense>
    </section>
  </main></PublicShell>;
}
