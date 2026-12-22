import { Suspense } from "react";
import { ArrowUpRight, Mail } from "lucide-react";
import { EnquiryForm } from "@/components/forms/forms";
import { PublicShell } from "@/components/layout/site";
import { BackLink } from "@/components/ui/back-link";
import { ContactEmailSkeleton } from "@/components/ui/route-skeletons";
import { LoadError } from "@/components/ui/states";
import { getSite } from "@/utils/public-content";
import { browseArea } from "@/utils/location/areas";
import { MediaImage } from "@/components/ui/media-image";

import { publicPageMetadata } from "@/utils/site-metadata";

export const metadata = publicPageMetadata("Contact", "Get in touch with AFTR.HYD about bookings, café partnerships and collaborations.");
export const dynamic = "force-dynamic";

async function ContactEmail() {
  const { settings, unavailable } = await getSite();
  return <section className="af-contact-email" aria-labelledby="contact-email-title">
    {unavailable ? <>
      <h2 className="sr-only" id="contact-email-title">Email the team</h2>
      <LoadError compact title="The contact email couldn’t load" text="You can still use the enquiry form." />
    </> : <a href={`mailto:${settings.contactEmail}`} className="af-contact-email-link" data-af-scroll="cta">
      <span className="af-icon-block af-lime" data-af-scroll-icon=""><Mail size={18} aria-hidden="true" /></span>
      <div><h2 id="contact-email-title">Prefer email?</h2><span>{settings.contactEmail}</span></div>
      <ArrowUpRight className="af-contact-email-arrow" size={19} aria-hidden="true" />
    </a>}
  </section>;
}

export default async function Contact({ searchParams }: { searchParams: Promise<{ topic?: string; area?: string }> }) {
  const { topic, area } = await searchParams;
  const cafe = topic === "cafe";
  const returnArea = browseArea(area);
  const dineHref = returnArea ? `/dine-in?${new URLSearchParams({ area: returnArea })}` : "/dine-in";

  return <PublicShell><main className="af-wrap af-contact">
    <BackLink className="af-contact-back" href={cafe ? dineHref : "/"}>{cafe ? "Back to Dine-In" : "Back to AFTR home"}</BackLink>
    <div className="af-contact-grid">
      <section className="af-contact-story" aria-labelledby="contact-title">
        <div className="af-contact-copy">
          {cafe && <span className="af-overline">Dine-In partnerships</span>}
          <h1 id="contact-title" data-af-scroll="heading">{cafe ? "Put your café on the map." : "Contact AFTR"}</h1>
          <p data-af-scroll="copy">{cafe ? "Get listed in the AFTR café guide, share an offer, or host an experience at your space." : "Reach out with a booking question, a collaboration, or an idea for Hyderabad."}</p>
        </div>
        <MediaImage className="af-contact-photo" data-af-scroll="photo" src={cafe ? "/aftr/coffee.jpg" : "/aftr/creative.jpg"} alt={cafe ? "Three friends bringing their coffees together" : "A crowd gathered in front of a concert stage"}
          width={900} height={400} sizes="(max-width: 790px) 92vw, (max-width: 1328px) 46vw, 600px" loading="eager" />
      </section>

      <section className="af-panel af-contact-message" aria-labelledby="contact-form-title">
        <h2 id="contact-form-title" data-af-scroll="quiet">{cafe ? "Tell us about your café" : "Send us a message"}</h2>
        <p data-af-scroll="copy">{cafe ? "Share your details so the AFTR team can get in touch." : "Choose a topic so we can direct your message to the right team."}</p>
        <EnquiryForm key={cafe ? "cafe" : "contact"} kind={cafe ? "Café partnership" : undefined} source={cafe ? "cafe" : "contact"} />
      </section>

      <Suspense fallback={<ContactEmailSkeleton />}><ContactEmail /></Suspense>
    </div>
  </main></PublicShell>;
}
