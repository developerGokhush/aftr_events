import Link from "next/link";
import type { SiteItem } from "@/shared/aftr-public-model";

export function OfferCard({ offer, cafe, preview, children }: { offer: SiteItem; cafe?: SiteItem; preview?: boolean; children?: React.ReactNode }) {
  return <article className="af-panel af-stack">
    {cafe && (preview ? <span className="af-marker">{cafe.title}</span> : <Link className="af-marker" href={`/dine-in/${cafe.slug}`}>{cafe.title}</Link>)}
    <h2>{offer.title}</h2>
    {offer.description && <p>{offer.description}</p>}
    {offer.details && <p className="af-content-text">{offer.details}</p>}
    {children}
  </article>;
}
