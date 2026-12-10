import { EnquiryForm } from "@/components/aftr/forms";
import { PageIntro, PillarLinks, PublicShell } from "@/components/aftr/site";
import { LoadError } from "@/components/aftr/states";
import { getSite } from "@/lib/aftr-public";

export const metadata = { title: "About" };
export const dynamic = "force-dynamic";

export default async function About() {
  const { settings, unavailable } = await getSite();
  return <PublicShell><main>
    <PageIntro eyebrow="About AFTR.HYD" title="Hyderabad, in good company." text={settings.about} />
    {unavailable && <div className="af-wrap mt-5"><LoadError compact title="The latest About details couldn’t load" /></div>}
    <section className="af-wrap af-section af-split">
      <div className="af-panel"><h2>Explore AFTR</h2><PillarLinks /></div>
      <div className="af-panel"><h2>Get AFTR updates</h2><p>Join the list for upcoming experiences and café drops.</p><div className="mt-4"><EnquiryForm kind="Newsletter" /></div></div>
    </section>
  </main></PublicShell>;
}
