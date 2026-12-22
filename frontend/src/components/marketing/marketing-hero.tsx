import { ArrowDown } from "lucide-react";
import { ScrollWords } from "@/components/motion/scroll-text";

export function MarketingHero() {
  return <section className="af-marketing-hero" aria-labelledby="marketing-title">
    <span className="af-overline" data-af-scroll="quiet">AFTR Marketing Studio</span>
    <h1 id="marketing-title" data-af-scroll-lines=""><ScrollWords text="Make Your Brand" /><br className="af-marketing-hero-break" />{" "}<ScrollWords text="Impossible to Scroll Past." start={3} /></h1>
    <p data-af-scroll="copy">Instagram growth, reels production, creator collaborations and launch campaigns for Hyderabad’s cafés, brands and festivals.</p>
    <div className="af-marketing-hero-actions">
      <a href="#brief" className="af-button af-lime af-fill-link"><span>Start a project</span></a>
      <a href="#capabilities" className="af-button af-marketing-secondary" data-af-scroll="cta">Explore services <ArrowDown size={16} aria-hidden="true" /></a>
    </div>
  </section>;
}
