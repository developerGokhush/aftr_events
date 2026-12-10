import { PageIntro, PublicShell } from "@/components/aftr/site";

export const metadata = { title: "Terms & Conditions" };

export default function TermsPage() {
  return (
    <PublicShell><main>
      <PageIntro eyebrow="AFTR Ticketing" title="Terms & Conditions" text="Last updated April 2026" />
      <div className="af-wrap af-section">
        <div className="prose prose-neutral prose-lg text-neutral-600 leading-relaxed max-w-none">

          
          <h2 className="text-2xl font-bold text-neutral-900 mt-10 mb-4">1. Agreement to Terms</h2>
          <p>
            By accessing or using the AFTR platform to discover, book, or host events, you agree to be bound by these generic Terms and Conditions. If you do not agree, you may not access our ticketing platform.
          </p>

          <h2 className="text-2xl font-bold text-neutral-900 mt-10 mb-4">2. Event Bookings and Entry</h2>
          <p>
            AFTR acts solely as a technology platform facilitating the exchange of tickets between hosts and consumers. When you purchase a ticket, you are confirming a direct transaction with the Event Organizer.
          </p>
          <ul className="list-disc pl-5 mt-4 space-y-2">
            <li>Tickets are highly dependent on the Organizer’s unique rules.</li>
            <li>Entry to any venue is entirely at the discretion of the Organizer and Venue Management.</li>
            <li>AFTR isn’t liable for physical injuries or losses incurred on venue premises.</li>
          </ul>

          <h2 className="text-2xl font-bold text-neutral-900 mt-10 mb-4">3. Prohibited Conduct</h2>
          <p>
            We strictly prohibit any abusive, fraudulent, or malicious behavior targeting our payment gateways or ticketing engines. Any artificial bots attempting to mass-buy or scalp tickets will be permanently blacklisted.
          </p>

          <h2 className="text-2xl font-bold text-neutral-900 mt-10 mb-4">4. Liability & Dispute Resolution</h2>
          <p>
            Because we do not run the physical events ourselves, AFTR expressly disclaims liability regarding the actual quality or safety of the events booked. We mediate disputes, but the final liability remains with the Host/Organizer.
          </p>
        </div>
      </div>
    </main></PublicShell>
  );
}
