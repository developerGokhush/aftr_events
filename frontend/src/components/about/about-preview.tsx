import Link from "next/link";
import { RelayArrow } from "@/components/motion/link-details";
import { MediaImage, photoSizes } from "@/components/ui/media-image";
import styles from "./about.module.css";

export function AboutPreview() {
  return <section className={`af-wrap ${styles.teaser}`} aria-labelledby="home-about-title">
    <div className={styles.teaserCopy}>
      <h2 id="home-about-title" data-af-scroll="heading">Hyderabad, in good company.</h2>
      <p data-af-scroll="copy">A live set in Jubilee Hills, a Sunday run in Sainikpuri, a workshop over coffee. AFTR.HYD by GoKhush brings people together through events like these and helps you discover the venues behind them.</p>
      <div className="af-actions">
        <Link className="af-button af-black af-relay-link" href="/about" data-af-scroll="cta">Get to know AFTR <RelayArrow /></Link>
      </div>
    </div>
    <div className={styles.teaserPhoto} data-af-scroll-media="from-right">
      <MediaImage src="/aftr/coffee.jpg" alt="Three people bringing their coffee cups together" fill sizes={photoSizes} />
    </div>
  </section>;
}
