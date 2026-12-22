import { CustomerSignInLink } from "@/components/account/customer-sign-in";
import { OfferCard } from "@/components/dining/offer-card";
import { OfferForm } from "@/components/forms/forms";
import { EmptyState, PageIntro, PublicShell } from "@/components/layout/site";
import { LoadError } from "@/components/ui/states";
import { getContent } from "@/utils/public-content";
import { getCustomerSession } from "@/utils/auth/customer-session";

import { publicPageMetadata } from "@/utils/site-metadata";

export const metadata = publicPageMetadata("Café offers", "Browse offers at independent cafés and save passes with AFTR.HYD.");
export const dynamic = "force-dynamic";

export default async function OffersPage() {
  const [{ items, unavailable }, { customer, unavailable: sessionUnavailable }] = await Promise.all([getContent(["cafe", "offer"]), getCustomerSession()]);
  const offers = items.filter(item => item.kind === "offer" && items.some(cafe => cafe.kind === "cafe" && cafe.id === item.cafe_id));
  return <PublicShell><main>
    <PageIntro title="Café offers in Hyderabad" text="Claim a pass and show it at the café to redeem a partner offer." />
    <section className="af-wrap af-section">
      {sessionUnavailable && offers.length > 0 && <div className="mb-4"><LoadError compact title="Your sign-in status couldn’t load" text="Try again to claim an offer." /></div>}
      {unavailable ? <LoadError title="Café offers couldn’t load" href="/dine-in" label="Explore Dine-In" /> :
        offers.length ? <div className="af-grid" data-af-scroll-grid="">{offers.map(offer => {
        const cafe = items.find(item => item.id === offer.cafe_id)!;
        return <OfferCard key={offer.id} offer={offer} cafe={cafe}>
          {!sessionUnavailable && (customer ? <OfferForm id={offer.id} /> : <CustomerSignInLink className="af-button af-black">Sign in to claim</CustomerSignInLink>)}
        </OfferCard>;
      })}</div> : <EmptyState title="No café offers right now" text="Check back for the next partner drop." href="/dine-in" label="Explore Dine-In" />}
    </section>
  </main></PublicShell>;
}
