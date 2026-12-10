/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { OfferForm } from "@/components/aftr/forms";
import { CustomerSignInLink } from "@/components/aftr/customer-sign-in";
import { DiningRequestForm } from "@/components/aftr/dining-forms";
import { PageIntro, PublicLoadError, PublicShell } from "@/components/aftr/site";
import { LoadError } from "@/components/aftr/states";
import { publicUrl } from "@/lib/aftr-model";
import { getContent } from "@/lib/aftr-public";
import { getCustomerSession } from "@/lib/customer-auth";

export const dynamic = "force-dynamic";

export default async function CafePage({ params }: { params: Promise<{ slug: string }> }) {
  const [{ slug }, { items, unavailable }, { customer, unavailable: sessionUnavailable }] =
    await Promise.all([params, getContent(["cafe", "offer"]), getCustomerSession()]);
  if (unavailable) return <PublicLoadError title="This café couldn’t load" href="/dine-in" label="Back to the café guide" />;
  const cafe = items.find(item => item.kind === "cafe" && item.slug === slug);
  if (!cafe) notFound();
  const offers = items.filter(item => item.kind === "offer" && item.cafe_id === cafe.id);
  return <PublicShell><main>
    <PageIntro eyebrow={cafe.locality || "AFTR Dine-In"} title={cafe.title} text={cafe.description} />
    <section className="af-wrap af-section">
      <Link href="/dine-in" className="af-back"><ArrowLeft size={15} /> Back to the café guide</Link>
      <div className="af-split">
        <img className="af-photo-panel" src={publicUrl(cafe.image_url) || "/aftr/coffee.jpg"} alt={cafe.title} />
        <div className="af-stack">
          <div className="af-panel"><h2>Plan your visit</h2>{cafe.label && <p>{cafe.label}</p>}{cafe.details && <p className="af-content-text">{cafe.details}</p>}{publicUrl(cafe.link_url) && <div className="af-actions"><a className="af-button af-outline" href={publicUrl(cafe.link_url)} target="_blank" rel="noreferrer">Visit website or map <ArrowUpRight size={16} /></a></div>}</div>
          <section className="af-panel af-stack"><div><h2>Request a table</h2><p>AFTR will confirm availability and any payment due in your dining bookings.</p></div>
            {sessionUnavailable ? <LoadError compact title="Your sign-in status couldn’t load" /> :
              customer ? <DiningRequestForm cafe={cafe.id} /> : <CustomerSignInLink className="af-button af-black">Sign in to request a table</CustomerSignInLink>}
          </section>
          {offers.map(offer => <div className="af-panel af-stack" key={offer.id}><div><span className="af-marker">Café offer</span><h3>{offer.title}</h3><p>{offer.description}</p>{offer.details && <p className="af-content-text">{offer.details}</p>}</div>{!sessionUnavailable && (customer ? <OfferForm id={offer.id} /> : <CustomerSignInLink className="af-button af-black">Sign in to claim</CustomerSignInLink>)}</div>)}
        </div>
      </div>
    </section>
  </main></PublicShell>;
}
