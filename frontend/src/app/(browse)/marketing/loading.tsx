import { PublicLoadingContent } from "@/components/layout/site";
import { MarketingHero } from "@/components/marketing/marketing-hero";
import { MarketingSkeleton } from "@/components/marketing/marketing-skeleton";

export default function Loading() {
  return <PublicLoadingContent className="af-wrap af-marketing">
    <MarketingHero />
    <MarketingSkeleton />
  </PublicLoadingContent>;
}
