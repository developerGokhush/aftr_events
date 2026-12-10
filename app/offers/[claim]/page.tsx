import Link from "next/link";
import { notFound } from "next/navigation";
import { CustomerSignInLink } from "@/components/aftr/customer-sign-in";
import { SaveOfferPassForm } from "@/components/aftr/forms";
import { PageIntro, PublicLoadError, PublicShell } from "@/components/aftr/site";
import { PassQr } from "@/lib/aftr-qr";
import { aftrDb } from "@/lib/aftr-db";
import { uuidPattern } from "@/lib/aftr-model";
import { getCustomerSession } from "@/lib/customer-auth";

export const dynamic = "force-dynamic";
export const metadata = { title: "Café offer pass", robots: { index: false, follow: false } };

export default async function OfferPass({ params }: { params: Promise<{ claim: string }> }) {
  const { claim } = await params;
  if (!uuidPattern.test(claim)) notFound();
  const [{ data, error }, { customer, unavailable }] = await Promise.all([
    aftrDb().from("aftr_offer_claims").select("offer_title,cafe_title,redeemed_at,customer_id").eq("id", claim).maybeSingle(),
    getCustomerSession(),
  ]);
  if (error) return <PublicLoadError title="This café pass couldn’t load" href="/passes?view=offers" label="My Passes" />;
  if (!data) notFound();
  if (unavailable) return <PublicLoadError title="Your sign-in status couldn’t load" />;
  if (data.customer_id) {
    if (!customer) return <PublicShell><main>
      <PageIntro eyebrow="AFTR Passes" title="Open your café pass" text="Sign in with the email you used to claim this offer." />
      <div className="af-wrap af-section"><CustomerSignInLink className="af-button af-black">Sign in to My Passes</CustomerSignInLink></div>
    </main></PublicShell>;
    if (customer.id !== data.customer_id) notFound();
  }

  return <PublicShell><main>
    <PageIntro eyebrow="Your Dine-In pass" title={data.offer_title} text={data.cafe_title} />
    <section className="af-wrap af-section"><div className="af-panel af-stack">
      <h2>{data.redeemed_at ? "Already redeemed" : "Show this pass at the café"}</h2>
      {!data.redeemed_at && <PassQr value={`AFTR-OFFER:${claim}`} label="Café offer QR code" />}
      <p className="af-break"><strong>Pass code</strong> <code>{claim}</code></p>
      {data.customer_id ? <Link className="af-button af-outline" href="/passes?view=offers">Back to My Passes</Link> : customer ? <SaveOfferPassForm id={claim} /> : <CustomerSignInLink className="af-button af-outline">Sign in to save pass</CustomerSignInLink>}
    </div></section>
  </main></PublicShell>;
}
