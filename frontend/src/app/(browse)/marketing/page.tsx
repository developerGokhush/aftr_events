import { Suspense } from "react";
import { MarketingBrief } from "@/components/marketing/marketing-brief";
import { CampaignCard, PackageCard, ServiceCard } from "@/components/marketing/marketing-cards";
import { MarketingHero } from "@/components/marketing/marketing-hero";
import { MarketingSkeleton } from "@/components/marketing/marketing-skeleton";
import { ContentSwap } from "@/components/motion/content-swap";
import { EmptyState, LoadError } from "@/components/ui/states";
import { getContent } from "@/utils/public-content";
import { publicPageMetadata } from "@/utils/site-metadata";

export const metadata = publicPageMetadata("Marketing", "Work with the AFTR studio on creative campaigns, content and event launches in Hyderabad.");
export const dynamic = "force-dynamic";

async function MarketingContent({ searchParams }: { searchParams: Promise<{ package?: string }> }) {
  const [{ items, unavailable }, { package: requested }] = await Promise.all([getContent(["service", "case", "package"]), searchParams]);
  const services = items.filter(item => item.kind === "service");
  const campaigns = items.filter(item => item.kind === "case");
  const packages = items.filter(item => item.kind === "package");
  const selected = packages.find(item => item.slug === requested)?.slug ?? "";

  return <div className="af-stream-content">
    <section id="capabilities" className="af-marketing-section" data-marketing-section="services" aria-labelledby="capabilities-title">
      <h2 data-af-scroll="heading" id="capabilities-title">Full-Stack Creative &amp; Performance Services</h2>
      {unavailable ? <LoadError title="Marketing content couldn’t load" text="Try again to see our services, campaigns and plans. You can still send a project brief below." /> :
        services.length > 0 ? <div className="af-grid af-marketing-grid" data-af-scroll-grid="">{services.map(item => <ServiceCard key={item.id} item={item} />)}</div> :
          <EmptyState title="Service listings are coming soon" text="Tell us what you’re working on and we’ll discuss how AFTR can help." href="#brief" label="Send a brief" />}
    </section>
    {!unavailable && <>
      <section className="af-marketing-section" aria-labelledby="campaigns-title">
          <h2 data-af-scroll="heading" id="campaigns-title">Recent Creative Drops</h2>
        {campaigns.length > 0 ? <div className="af-grid af-marketing-grid" data-af-scroll-grid="">{campaigns.map(item => <CampaignCard key={item.id} item={item} />)}</div> :
          <EmptyState title="Campaigns are coming soon" text="Published case studies will appear here." />}
      </section>
      <section className="af-marketing-section" aria-labelledby="growth-plans-title">
          <h2 data-af-scroll="heading" id="growth-plans-title">Transparent Growth Plans</h2>
        {packages.length > 0 ? <div className="af-grid af-marketing-grid" data-af-scroll-grid="">{packages.map((item, index) =>
          <PackageCard key={item.id} item={item} featured={packages.length >= 3 && index === 1} />)}</div> :
          <EmptyState title="Growth plans are coming soon" text="Share your scope and budget for a proposal." />}
      </section>
    </>}
    <section className="af-panel af-marketing-brief" id="brief" aria-labelledby="brief-title">
      <header>
          <h2 data-af-scroll="heading" id="brief-title">Let’s Grow Your Brand</h2>
        <p data-af-scroll="copy">Share a few details about your project and the AFTR team will get in touch.</p>
      </header>
      <MarketingBrief selected={selected} packages={packages.map(({ slug, title }) => ({ slug, title }))} />
    </section>
  </div>;
}

export default function Marketing({ searchParams }: { searchParams: Promise<{ package?: string }> }) {
  return <main className="af-wrap af-marketing">
    <MarketingHero />
    <ContentSwap><Suspense fallback={<MarketingSkeleton />}><MarketingContent searchParams={searchParams} /></Suspense></ContentSwap>
  </main>;
}
