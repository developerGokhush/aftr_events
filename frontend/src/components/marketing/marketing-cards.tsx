import Link from "next/link";
import { ArrowRight, Check, CircleCheck } from "lucide-react";
import { cardSizes, MediaImage } from "@/components/ui/media-image";
import { lines, publicUrl } from "@/shared/aftr-model";
import type { SiteItem } from "@/shared/aftr-public-model";
import { campaignDetails } from "@/shared/marketing-content";

function Deliverables({ details, packageList = false }: { details: string; packageList?: boolean }) {
  const items = lines(details);
  const Icon = packageList ? CircleCheck : Check;
  return items.length > 0 && <ul className="af-marketing-deliverables">
    {items.map((item, index) => <li key={index}><Icon size={16} aria-hidden="true" />{item.replace(/^[-•✓]\s+/u, "")}</li>)}
  </ul>;
}

type CardProps = { item: SiteItem; preview?: boolean };

export function ServiceCard({ item, preview }: CardProps) {
  const Heading = preview ? "h2" : "h3";
  return <article className="af-panel af-marketing-card">
    {item.label && <span className="af-marketing-card-label af-lime" data-af-scroll="quiet">{item.label}</span>}
    <Heading>{item.title}</Heading>
    {item.description && <p>{item.description}</p>}
    <Deliverables details={item.details} />
  </article>;
}

export function CampaignCard({ item, preview }: CardProps) {
  const Heading = preview ? "h2" : "h3";
  const image = publicUrl(item.image_url);
  const { result, notes } = campaignDetails(item.details);
  return <article className="af-card af-marketing-campaign">
    {image && <div className="af-card-image" data-af-scroll-media="from-right"><MediaImage src={image} alt="" fill sizes={cardSizes} /></div>}
    <div className="af-card-body">
      {item.label && <span className="af-overline">{item.label}</span>}
      <Heading>{item.title}</Heading>
      {result && <span className="af-marketing-card-label af-yellow">{result}</span>}
      {item.description && <p>{item.description}</p>}
      {notes && <p className="af-content-text">{notes}</p>}
    </div>
  </article>;
}

export function PackageCard({ item, featured, preview }: CardProps & { featured?: boolean }) {
  const Heading = preview ? "h2" : "h3";
  const href = `/marketing?${new URLSearchParams({ package: item.slug })}#brief`;
  return <article className="af-panel af-marketing-card af-marketing-package" data-featured={featured || undefined}>
    {featured && <span className="af-marketing-card-label af-black">Featured plan</span>}
    <Heading>{item.title}</Heading>
    {item.label && <p className="af-marketing-price">{item.label}</p>}
    {item.description && <p>{item.description}</p>}
    <Deliverables details={item.details} packageList />
    {!preview && <Link className="af-button af-black" data-af-scroll="cta" href={href}>Select {item.title} <ArrowRight size={16} aria-hidden="true" /></Link>}
  </article>;
}
