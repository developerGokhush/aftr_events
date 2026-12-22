import Link from "next/link";
import { ArrowRight, ArrowUpRight, Camera, Coffee, Megaphone, Ticket } from "lucide-react";
import styles from "@/components/about/about.module.css";
import { EnquiryForm } from "@/components/forms/forms";
import { MediaImage, photoSizes } from "@/components/ui/media-image";
import { LoadError } from "@/components/ui/states";
import { defaultSite } from "@/shared/aftr-model";
import { getSite } from "@/utils/public-content";
import { publicPageMetadata } from "@/utils/site-metadata";

export const metadata = publicPageMetadata("About", "Meet AFTR.HYD by GoKhush. Discover the live gigs, workshops, community runs and café collaborations that bring Hyderabad together.");
export const dynamic = "force-dynamic";

const waysToExplore = [
  {
    title: "Experiences", icon: Ticket, tone: "lime", href: "/events", action: "Browse experiences",
    description: "Find live gigs, hands-on art workshops, social runs and community meetups. Explore what’s coming up and book a pass for the plans you want to join.",
  },
  {
    title: "Dine-In", icon: Coffee, tone: "yellow", href: "/dine-in", action: "Explore the café guide",
    description: "Discover independent cafés and neighborhood hangouts. Find out where to go, check what the venue offers, and claim a café pass when a partner offer is available.",
  },
  {
    title: "Marketing", icon: Megaphone, tone: "lilac", href: "/marketing", action: "Explore the creative studio",
    description: "Work with AFTR on event launches, creator collaborations, photography and short-form video. The studio helps local brands and organizers reach people in Hyderabad.",
  },
];

const experiences = [
  {
    category: "Live music", title: "Band Payanam Live", venue: "Jammin Junction, Jubilee Hills",
    description: "AFTR hosted Band Payanam for a live set that brought Telugu, Hindi and English favourites into one room.",
    href: "https://events.communitie.in/events/band-payanam-live-a-journey-a-sound-a-feeling",
  },
  {
    category: "Creative workshop", title: "Vision Board Making Workshop", venue: "Third Wave Coffee, Sainikpuri",
    description: "Together with Third Wave Coffee, AFTR hosted a hands-on workshop where participants turned their goals into collages they could take home.",
    href: "/events/38a03bfa-60d9-4e4b-af35-42978370d243",
  },
  {
    category: "Community run", title: "AFTR Run", venue: "True Black, Sainikpuri",
    description: "AFTR and True Black brought regular runners and people getting back into fitness together for a Sunday morning run, followed by cappuccinos.",
    href: "/events/1aa0830c-861e-4fa0-b62a-c95f212a0724",
  },
];

export default async function About() {
  const { settings, unavailable } = await getSite();
  return <main>
    <section className={`af-wrap ${styles.hero}`} aria-labelledby="about-title">
      <div>
        <span className="af-overline">AFTR.HYD by GoKhush</span>
        <h1 id="about-title" data-af-scroll="heading">Hyderabad, in good company.</h1>
        <p data-af-scroll="copy">{settings.about}</p>
        <div className="af-actions">
          <Link href="/events" className="af-button af-black" data-af-scroll="cta">Find your next plan <ArrowRight size={17} aria-hidden="true" /></Link>
          <a href={defaultSite.instagram} className="af-button af-outline" target="_blank" rel="noreferrer" data-af-scroll="cta"><Camera size={17} aria-hidden="true" /> Follow @aftr.hyd</a>
        </div>
      </div>
      <div className={styles.photo} data-af-scroll-media="from-left">
        <MediaImage src="/aftr/creative.jpg" alt="A crowd gathered in front of a brightly lit concert stage" fill sizes={photoSizes} loading="eager" fetchPriority="high" />
      </div>
    </section>

    {unavailable && <div className="af-wrap mb-5"><LoadError compact title="The latest About details couldn’t load" /></div>}

    <section className={styles.overview} aria-labelledby="about-explore-title">
      <div className="af-wrap af-section">
        <div className="af-section-head"><div>
          <h2 id="about-explore-title" data-af-scroll="heading">What AFTR does</h2>
          <p data-af-scroll="copy">Your first plan could be a gig in Jubilee Hills or a painting workshop at a café. Come with friends or come on your own and meet people who are into the same things.</p>
        </div></div>
        <div className="af-grid" data-af-scroll-grid="">
          {waysToExplore.map(({ title, icon: Icon, tone, href, action, description }) => <article key={title} className={`af-panel ${styles.card}`}>
            <span className={`af-icon-block af-${tone}`}><Icon size={21} aria-hidden="true" /></span>
            <h3>{title}</h3>
            <p>{description}</p>
            <Link className={styles.cardLink} href={href}>{action} <ArrowRight size={16} aria-hidden="true" /></Link>
          </article>)}
        </div>
      </div>
    </section>

    <section className="af-wrap af-section" aria-labelledby="about-experiences-title">
      <div className="af-section-head">
        <div>
          <h2 id="about-experiences-title" data-af-scroll="heading">A look at past AFTR events</h2>
          <p data-af-scroll="copy">The event directory also includes a live jam with Adarsh Naini at Fusion Stories and a Lippan art workshop at Antidote Coffee in Gachibowli.</p>
        </div>
        <Link href="/events?view=past" className="af-button af-outline" data-af-scroll="cta">See past events <ArrowRight size={17} aria-hidden="true" /></Link>
      </div>
      <div className="af-grid" data-af-scroll-grid="">
        {experiences.map(({ category, title, venue, description, href }) => <article key={title} className={`${styles.card} ${styles.event}`}>
          <span className="af-overline">{category}</span>
          <h3>{title}</h3>
          <p className={styles.venue}>{venue}</p>
          <p>{description}</p>
          <Link className={styles.cardLink} href={href} aria-label={`Read the event listing for ${title}`}>Read the listing <ArrowUpRight size={16} aria-hidden="true" /></Link>
        </article>)}
      </div>
    </section>

    <section className={`af-wrap af-section af-split ${styles.connect}`} aria-label="Ways to get involved">
      <div className={`af-panel ${styles.partner}`}>
        <h2 data-af-scroll="heading">Bring an idea to AFTR</h2>
        <p data-af-scroll="copy">Planning a gig, a workshop or a run? Tell us what you’re putting together. Cafés can partner with AFTR to list their space, share an offer or host a gathering.</p>
        <div className="af-actions">
          <Link href="/host" className="af-button af-lime">Host an event <ArrowRight size={17} aria-hidden="true" /></Link>
          <Link href="/contact?topic=cafe" className="af-button af-yellow">Partner with AFTR</Link>
        </div>
      </div>
      <div className="af-panel">
        <h2 data-af-scroll="heading">Get AFTR updates</h2>
        <p data-af-scroll="copy">Join the mailing list for upcoming experiences and café offers.</p>
        <div className="mt-4"><EnquiryForm kind="Newsletter" source="about" /></div>
      </div>
    </section>
  </main>;
}
