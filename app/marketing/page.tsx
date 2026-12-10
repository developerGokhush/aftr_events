/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { EnquiryForm } from "@/components/aftr/forms";
import { PublicShell } from "@/components/aftr/site";
import { LoadError } from "@/components/aftr/states";
import { getContent } from "@/lib/aftr-public";
import { publicUrl } from "@/lib/aftr-model";

export const metadata = { title: "Marketing" };
export const dynamic = "force-dynamic";
const defaultServices: { title: string; description: string; details?: string }[] = [
  { title: "Content & production", description: "Short-form video, editorial photography and launch content for local brands." },
  { title: "Creator collaborations", description: "Creative partnerships and curated experiences that put your brand in front of local audiences." },
  { title: "Events & campaigns", description: "Campaign planning, brand activations and event promotion across Hyderabad." },
];

export default async function Marketing() {
  const { items, unavailable } = await getContent(["service", "case", "package"]);
  const services = items.filter(item => item.kind === "service");
  return <PublicShell><main>
    <section className="af-intro"><div className="af-wrap af-split af-dine-hero">
      <div><span className="af-kicker">AFTR Marketing</span><h1>Made to move the city.</h1><p>Creative work for people building something in Hyderabad.</p><div className="af-actions"><Link href="#brief" className="af-button af-black">Tell us about your project <ArrowUpRight size={17} /></Link></div></div>
      <img className="af-photo-panel" src="/aftr/creative.jpg" alt="A live music performance with colorful stage lights" />
    </div></section>
    <section className="af-wrap af-section">
      <div className="af-section-head"><div><h2>What we do.</h2><p>From the first idea to launch day.</p></div></div>
      {unavailable && <div className="mb-4"><LoadError compact title="Our latest marketing work couldn’t load" text="You can still read about our services and send us your brief." /></div>}
      <div className="af-grid af-service-grid">{(services.length ? services : defaultServices).map(item => <article className="af-panel" key={item.title}><h3>{item.title}</h3><p>{item.description}</p>{item.details && <p className="af-content-text">{item.details}</p>}</article>)}</div>
    </section>
    {(["case", "package"] as const).map(kind => {
      const entries = items.filter(item => item.kind === kind);
      return entries.length > 0 && <section className="af-wrap af-section" key={kind}><div className="af-section-head"><div><h2>{kind === "case" ? "Selected work." : "Ways to work together."}</h2></div></div>
        <div className="af-grid">{entries.map(item => <article className="af-card" key={item.id}>{publicUrl(item.image_url) && <div className="af-card-image"><img src={publicUrl(item.image_url)} alt="" loading="lazy" /></div>}<div className="af-card-body"><span className="af-marker">{item.label}</span><h3>{item.title}</h3><p>{item.description}</p>{item.details && <p className="af-content-text">{item.details}</p>}</div></article>)}</div>
      </section>;
    })}
    <section className="af-dark-section" id="brief"><div className="af-wrap af-section af-split"><div className="af-section-head"><div><h2>Let’s work together.</h2><p>Share your goals, timeline and what you’re looking for. The AFTR team will get in touch.</p></div></div><div className="af-panel"><EnquiryForm kind="Marketing project" /></div></div></section>
  </main></PublicShell>;
}
