import Link from "next/link";
import { ArrowUpRight, MapPin, QrCode } from "lucide-react";
import { CustomerSignInLink } from "@/components/account/customer-sign-in";
import { OfferForm } from "@/components/forms/forms";
import { cardSizes, MediaImage, photoSizes } from "@/components/ui/media-image";
import { publicUrl } from "@/shared/aftr-model";
import type { SiteItem } from "@/shared/aftr-public-model";
import { getCustomerSession } from "@/utils/auth/customer-session";

export async function CafeTile({ cafe, offers = [], directory = false }: { cafe: SiteItem; offers?: SiteItem[]; directory?: boolean }) {
  const href = `/dine-in/${cafe.slug}`;
  const session = offers.length ? await getCustomerSession() : null;
  const CafeHeading = directory ? "h2" : "h3";
  const OfferHeading = directory ? "h3" : "h4";
  return <article className="af-card af-cafe-tile">
    <Link href={href} className="af-card-image af-cafe-image" data-af-scroll-media="from-right" aria-label={`Explore ${cafe.title}`}>
      <MediaImage src={publicUrl(cafe.image_url) || "/aftr/coffee.jpg"} alt="" fill sizes={directory ? photoSizes : cardSizes} />
      {cafe.label && <span className="af-badge" data-af-scroll="quiet">{cafe.label}</span>}
    </Link>
    <div className="af-card-body">
      <CafeHeading className="af-cafe-title"><Link href={href}>{cafe.title}</Link></CafeHeading>
      {cafe.locality && <p className="af-place"><MapPin size={14} aria-hidden="true" /> {cafe.locality}</p>}
      {cafe.description && <p>{cafe.description}</p>}
      {offers.length > 0 && <ul className="af-cafe-offers" aria-label={`Offers at ${cafe.title}`}>
        {offers.map(offer => {
          const offerHref = `${href}#offer-${offer.id}`;
          return <li className="af-cafe-offer" key={offer.id}>
            <div>
              <span className="af-kicker af-yellow">{offer.label || "Café offer"}</span>
              <OfferHeading className="af-cafe-offer-title"><Link href={offerHref}>{offer.title}</Link></OfferHeading>
              {offer.description && <p>{offer.description}</p>}
              <Link href={offerHref} className="af-cafe-offer-details">Offer details</Link>
            </div>
            {session?.unavailable ? <Link href={offerHref} className="af-button af-black af-button-small">View offer <ArrowUpRight size={14} aria-hidden="true" /></Link> :
              session?.customer ? <OfferForm id={offer.id} compact title={offer.title} /> :
                <CustomerSignInLink className="af-button af-black af-button-small"><QrCode size={15} aria-hidden="true" /> Sign in to claim</CustomerSignInLink>}
          </li>;
        })}
      </ul>}
    </div>
    <Link href={href} className="af-card-foot af-cafe-foot" data-af-scroll="cta">View café & directions <ArrowUpRight size={17} aria-hidden="true" /></Link>
  </article>;
}
