import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { EnquiryForm } from "@/components/aftr/forms";
import { PageIntro, PublicShell } from "@/components/aftr/site";

export const metadata = { title: "Host an event" };

export default function Host() {
  return <PublicShell><main>
    <PageIntro eyebrow="For organizers" title="Host with AFTR." text="Bring your next workshop, gig, run or community gathering to Hyderabad." />
    <section className="af-wrap af-section af-split">
      <div className="af-panel"><h2>From listing to check-in.</h2><p>Publish an event page, set up ticket tiers, track bookings and check in guests with QR passes.</p><div className="af-actions"><Link href="/admin" className="af-button af-outline">Organizer login <ArrowUpRight size={16} /></Link></div></div>
      <div className="af-panel"><h2>Pitch your event</h2><EnquiryForm kind="Host an event" /></div>
    </section>
  </main></PublicShell>;
}
