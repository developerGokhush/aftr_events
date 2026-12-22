import { notFound } from "next/navigation";
import { cache } from "react";
import { BackLink } from "@/components/ui/back-link";
import { OfferForm } from "@/components/forms/forms";
import { CustomerSignInLink } from "@/components/account/customer-sign-in";
import { DiningRequestForm } from "@/components/dining/dining-forms";
import { CafeVisit } from "@/components/dining/cafe-visit";
import { PageIntro, PublicLoadError, PublicShell } from "@/components/layout/site";
import { EmptyState, LoadError } from "@/components/ui/states";
import { publicUrl } from "@/shared/aftr-model";
import { getContent } from "@/utils/public-content";
import { getCustomerSession } from "@/utils/auth/customer-session";
import { publicPageMetadata } from "@/utils/site-metadata";

export const dynamic = "force-dynamic";

type CafePageProps = { params: Promise<{ slug: string }> };
const getCafes = cache(() => getContent(["cafe", "offer"]));

export async function generateMetadata({ params }: CafePageProps) {
  const [{ slug }, { items }] = await Promise.all([params, getCafes()]);
  const cafe = items.find(item => item.kind === "cafe" && item.slug === slug);
  if (!cafe) return { title: "Café guide" };
  return publicPageMetadata(cafe.title, cafe.description || `Explore ${cafe.title} in the AFTR.HYD café guide.`,
    { url: publicUrl(cafe.image_url) || "/aftr/coffee.jpg", alt: cafe.title });
}

export default async function CafePage({ params }: CafePageProps) {
  const [{ slug }, { items, unavailable }, { customer, unavailable: sessionUnavailable }] =
    await Promise.all([params, getCafes(), getCustomerSession()]);
  if (unavailable) return <PublicLoadError title="This café couldn’t load" href="/dine-in" label="Back to the café guide" back />;
  const cafe = items.find(item => item.kind === "cafe" && item.slug === slug);
  if (!cafe) notFound();
  const offers = items.filter(item => item.kind === "offer" && item.cafe_id === cafe.id);
  return <PublicShell><main>
    <PageIntro eyebrow={cafe.locality || "AFTR Dine-In"} title={cafe.title} text={cafe.description} />
    <section className="af-wrap af-section">
      <BackLink href="/dine-in">Back to the café guide</BackLink>
      <CafeVisit cafe={cafe}>
          <section className="af-panel af-stack"><div><h2 data-af-scroll="heading">Request a table</h2><p data-af-scroll="copy">AFTR will confirm availability and any payment due in your dining bookings.</p></div>
            {sessionUnavailable ? <LoadError compact title="Your sign-in status couldn’t load" /> :
              customer ? <DiningRequestForm cafe={cafe.id} /> : <CustomerSignInLink className="af-button af-black">Sign in to request a table</CustomerSignInLink>}
          </section>
          {offers.map(offer => <div className="af-panel af-stack" data-af-scroll="quiet" id={`offer-${offer.id}`} key={offer.id}><div><span className="af-marker">{offer.label || "Café offer"}</span><h3>{offer.title}</h3><p>{offer.description}</p>{offer.details && <p className="af-content-text">{offer.details}</p>}</div>{!sessionUnavailable && (customer ? <OfferForm id={offer.id} /> : <CustomerSignInLink className="af-button af-black">Sign in to claim</CustomerSignInLink>)}</div>)}
          {offers.length === 0 && <EmptyState compact title="No offers at this café yet" href="/offers" label="Browse café offers" />}
      </CafeVisit>
    </section>
  </main></PublicShell>;
}
