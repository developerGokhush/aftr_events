import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { EnquiryForm } from "@/components/forms/forms";
import { PageIntro, PublicShell } from "@/components/layout/site";

import { publicPageMetadata } from "@/utils/site-metadata";

export const metadata = publicPageMetadata("Host an event", "Tell AFTR.HYD about your event and reach people looking for things to do in Hyderabad.");

export default function Host() {
  return <PublicShell><main>
    <PageIntro eyebrow="For organizers" title="Host with AFTR." text="Bring your next workshop, gig, run or community gathering to Hyderabad." />
    <section className="af-wrap af-section af-split">
      <div className="af-panel"><h2 data-af-scroll="heading">From listing to check-in.</h2><p data-af-scroll="copy">Publish an event page, set up ticket tiers, track bookings and check in guests with QR passes.</p><div className="af-actions"><Link href="/admin" className="af-button af-outline" data-af-scroll="cta">Organizer login <ArrowUpRight size={16} /></Link></div></div>
      <div className="af-panel"><h2 data-af-scroll="quiet">Pitch your event</h2><EnquiryForm kind="Host an event" source="host" /></div>
    </section>
  </main></PublicShell>;
}
