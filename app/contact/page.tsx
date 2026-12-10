import { EnquiryForm } from "@/components/aftr/forms";
import { PageIntro, PublicShell } from "@/components/aftr/site";
import { LoadError } from "@/components/aftr/states";
import { getSite } from "@/lib/aftr-public";

export const metadata = { title: "Contact" };
export const dynamic = "force-dynamic";

export default async function Contact({ searchParams }: { searchParams: Promise<{ topic?: string }> }) {
  const [{ settings, unavailable }, params] = await Promise.all([getSite(), searchParams]);
  const cafe = params.topic === "cafe";
  return <PublicShell><main>
    <PageIntro eyebrow={cafe ? "Dine-In partnerships" : "Contact"} title={cafe ? "Put your café on the map." : "Say hello."} text={cafe ? "Tell us about your café and the kind of experience you want to share." : "Questions, collaborations or ideas for Hyderabad? We’d love to hear from you."} />
    <section className="af-wrap af-section af-split"><div className="af-panel af-stack"><h2>Email the team</h2>
      {unavailable ? <LoadError compact title="The contact email couldn’t load" text="You can still send an enquiry using the form." /> :
        <a className="af-break underline" href={`mailto:${settings.contactEmail}`}>{settings.contactEmail}</a>}
    </div><div className="af-panel"><EnquiryForm kind={cafe ? "Café partnership" : undefined} /></div></section>
  </main></PublicShell>;
}
