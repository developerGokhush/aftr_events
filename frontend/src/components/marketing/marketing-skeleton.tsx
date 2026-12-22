import { LoadingArea, Skeleton, SkeletonFields, SkeletonLines } from "@/components/ui/skeleton";

export function MarketingSkeleton() {
  return <LoadingArea label="Loading marketing services, campaigns and plans">
    {(["services", "campaigns", "packages"] as const).map(section => <div className="af-marketing-section" key={section} data-marketing-section={section}>
      <Skeleton width="min(78%, 560px)" height={38} className="af-marketing-skeleton-heading" />
      <div className="af-grid af-marketing-grid">
        {[0, 1, 2].map(index => section === "campaigns" ? <div className="af-card af-marketing-campaign" key={index}>
          <Skeleton className="af-card-image af-sk-image" />
          <div className="af-card-body af-sk-stack">
            <Skeleton width="44%" height={12} /><Skeleton width="82%" height={24} />
            <Skeleton width="52%" height={22} className="af-sk-pill" /><SkeletonLines />
          </div>
        </div> : <div className="af-panel af-marketing-card" key={index}>
          <Skeleton width="52%" height={21} className="af-sk-pill" /><Skeleton width="80%" height={25} />
          <SkeletonLines />
          <div className="af-marketing-deliverables"><SkeletonLines widths={["83%", "74%", "79%", "66%"]} /></div>
          {section === "packages" && <Skeleton width="100%" height={44} className="af-sk-pill" />}
        </div>)}
      </div>
    </div>)}
    <div className="af-panel af-marketing-brief">
      <div className="af-marketing-brief-form af-sk-stack">
        <Skeleton width="64%" height={40} className="mx-auto" />
        <div className="af-form-row"><SkeletonFields count={3} /><SkeletonFields count={3} /></div>
        <Skeleton width="100%" height={115} /><Skeleton width="100%" height={48} className="af-sk-pill" />
      </div>
    </div>
  </LoadingArea>;
}
