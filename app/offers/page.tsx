import Link from "next/link";
import { CustomerSignInLink } from "@/components/aftr/customer-sign-in";
import { OfferForm } from "@/components/aftr/forms";
import { EmptyState, PageIntro, PublicShell } from "@/components/aftr/site";
import { LoadError } from "@/components/aftr/states";
import { getContent } from "@/lib/aftr-public";
import { getCustomerSession } from "@/lib/customer-auth";

export const metadata = { title: "Café offers" };
export const dynamic = "force-dynamic";

export default async function OffersPage() {
  const [{ items, unavailable }, { customer, unavailable: sessionUnavailable }] = await Promise.all([getContent(["cafe", "offer"]), getCustomerSession()]);
  const offers = items.filter(item => item.kind === "offer" && items.some(cafe => cafe.kind === "cafe" && cafe.id === item.cafe_id));
  return <PublicShell><main>
    <PageIntro eyebrow="AFTR Dine-In" title="A little extra." text="Claim a pass and show it at the café to redeem a partner offer." />
    <section className="af-wrap af-section">
      {sessionUnavailable && offers.length > 0 && <div className="mb-4"><LoadError compact title="Your sign-in status couldn’t load" text="Try again to claim an offer." /></div>}
      {unavailable ? <LoadError title="Café offers couldn’t load" href="/dine-in" label="Explore Dine-In" /> :
        offers.length ? <div className="af-grid">{offers.map(offer => {
        const cafe = items.find(item => item.id === offer.cafe_id)!;
        return <article className="af-panel af-stack" key={offer.id}>
          <Link className="af-marker" href={`/dine-in/${cafe.slug}`}>{cafe.title}</Link><h2>{offer.title}</h2><p>{offer.description}</p>{offer.details && <p className="af-content-text">{offer.details}</p>}
          {!sessionUnavailable && (customer ? <OfferForm id={offer.id} /> : <CustomerSignInLink className="af-button af-black">Sign in to claim</CustomerSignInLink>)}
        </article>;
      })}</div> : <EmptyState title="No café offers right now" text="Check back for the next partner drop." href="/dine-in" label="Explore Dine-In" />}
    </section>
  </main></PublicShell>;
}
