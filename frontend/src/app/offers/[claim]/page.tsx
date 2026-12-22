/* eslint-disable @next/next/no-img-element */
import { notFound } from "next/navigation";
import { BackLink } from "@/components/ui/back-link";
import { CustomerSignInLink } from "@/components/account/customer-sign-in";
import { SaveOfferPassForm } from "@/components/forms/forms";
import { PageIntro, PublicLoadError, PublicShell } from "@/components/layout/site";
import { backendRead } from "@/utils/api";
import { uuidPattern } from "@/shared/aftr-model";

export const dynamic = "force-dynamic";
export const metadata = { title: "Café offer pass", robots: { index: false, follow: false } };

export default async function OfferPass({ params }: { params: Promise<{ claim: string }> }) {
  const { claim } = await params;
  if (!uuidPattern.test(claim)) notFound();
  const pass = await backendRead("offer-pass", { id: claim }).catch(() => ({ status: "unavailable" } as const));
  if (pass.status === "unavailable") return <PublicLoadError title="This café pass couldn’t load" href="/passes?view=offers" label="My Passes" />;
  if (pass.status === "missing") notFound();
  if (pass.status === "sign-in") return <PublicShell><main>
    <PageIntro eyebrow="AFTR Passes" title="Open your café pass" text="Sign in with the email you used to claim this offer." />
    <div className="af-wrap af-section"><CustomerSignInLink className="af-button af-black">Sign in to My Passes</CustomerSignInLink></div>
  </main></PublicShell>;

  return <PublicShell><main>
    <PageIntro eyebrow="Your Dine-In pass" title={pass.offer} text={pass.cafe} />
    <section className="af-wrap af-section"><div className="af-panel af-stack">
      <h2>{pass.redeemed ? "Already redeemed" : "Show this pass at the café"}</h2>
      {pass.qr && <img src={pass.qr} alt="Café offer QR code" width={190} height={190} />}
      <p className="af-break"><strong>Pass code</strong> <code>{claim}</code></p>
      {pass.saved ? <BackLink href="/passes?view=offers">Back to My Passes</BackLink> : <SaveOfferPassForm id={claim} />}
    </div></section>
  </main></PublicShell>;
}
