import { ArrowUpRight } from "lucide-react";
import { MediaImage, photoSizes } from "@/components/ui/media-image";
import { publicUrl } from "@/shared/aftr-model";
import type { SiteItem } from "@/shared/aftr-public-model";

export function CafeVisit({ cafe, children }: { cafe: SiteItem; children?: React.ReactNode }) {
  const visitUrl = publicUrl(cafe.link_url);
  return <div className="af-split">
    <MediaImage className="af-photo-panel" data-af-scroll="photo" src={publicUrl(cafe.image_url) || "/aftr/coffee.jpg"} alt={cafe.title}
      width={900} height={600} sizes={photoSizes} loading="eager" fetchPriority="high" />
    <div className="af-stack">
      <section className="af-panel"><h2 data-af-scroll="heading">Plan your visit</h2>
        {cafe.label && <p>{cafe.label}</p>}
        {cafe.details && <p className="af-content-text" data-af-scroll="copy">{cafe.details}</p>}
        {visitUrl && <div className="af-actions"><a className="af-button af-outline" data-af-scroll="cta" href={visitUrl} target="_blank" rel="noreferrer">
          Visit website or map <ArrowUpRight size={16} aria-hidden="true" />
        </a></div>}
      </section>
      {children}
    </div>
  </div>;
}
