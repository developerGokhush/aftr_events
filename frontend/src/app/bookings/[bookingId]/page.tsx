"use client";

/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { use, useEffect, useRef, useState } from "react";
import { ArrowUpRight, CalendarDays, Clock, Expand, MapPin, Share2, Ticket, X } from "lucide-react";
import { BackLink } from "@/components/ui/back-link";
import { TicketSkeleton } from "@/components/ui/skeleton";
import { EmptyState, LoadError } from "@/components/ui/states";
import { customerLoginPath } from "@/shared/customer-paths";
import { lines, publicUrl } from "@/shared/aftr-model";

type Booking = {
  id: string;
  payment_id: string;
  user_name: string;
  qr: string;
  tickets: { name: string; quantity: number; ticket_value?: number }[];
  events: { name?: string; date?: string; time?: string; venue?: string; location?: string; image_urls?: unknown; terms_conditions?: unknown } | null;
};

export default function BookingPage({ params }: { params: Promise<{ bookingId: string }> }) {
  const { bookingId } = use(params);
  return <BookingTicket key={bookingId} bookingId={bookingId} />;
}

function BookingTicket({ bookingId }: { bookingId: string }) {
  const [booking, setBooking] = useState<Booking | null>(null);
  const [error, setError] = useState<"sign-in" | "missing" | "failed">();
  const [attempt, setAttempt] = useState(0);
  const [shareMessage, setShareMessage] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const controller = new AbortController();
    async function loadBooking() {
      try {
        const response = await fetch(`/api/booking-pass/${encodeURIComponent(bookingId)}`, { cache: "no-store", signal: controller.signal });
        if (controller.signal.aborted) return;
        if (response.status === 401) {
          setError("sign-in");
          return;
        }
        if (response.status === 404) {
          setError("missing");
          return;
        }
        if (!response.ok) throw new Error("Booking unavailable.");
        const data: Booking = await response.json();
        if (!controller.signal.aborted) setBooking(data);
      } catch {
        if (!controller.signal.aborted) setError("failed");
      }
    }
    void loadBooking();
    return () => controller.abort();
  }, [bookingId, attempt]);

  async function share() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setShareMessage("Ticket link copied.");
    } catch {
      setShareMessage("Copy the ticket URL from your address bar.");
    }
  }

  if (error) return <main className="af-wrap af-section">
    {error === "sign-in" ? <EmptyState heading="h1" title="Sign in to open your ticket" text="Use the email you booked with to view your booking and entry QR." href={customerLoginPath(`/bookings/${bookingId}`)} label="Sign in" /> :
      error === "missing" ? <EmptyState heading="h1" title="Booking not found" text="Check the link or look for your ticket in My Passes." href="/passes" label="My Passes" /> :
      <LoadError heading="h1" title="Your booking couldn’t load" href="/passes" label="My Passes"
        onRetry={() => { setError(undefined); setAttempt(count => count + 1); }} />}
  </main>;

  if (!booking) return <TicketSkeleton />;

  const event = booking.events;
  const terms = lines(event?.terms_conditions);
  const image = publicUrl(lines(event?.image_urls)[0]) || "/aftr/city-nights.jpg";
  const map = publicUrl(event?.location);
  const guests = booking.tickets.reduce((sum, item) => sum + Number(item.quantity) * Number(item.ticket_value ?? 1), 0);
  return <main className="af-wrap af-section af-stack">
    <div className="af-workflow-heading" data-af-scroll-workflow="">
      <div className="af-ticket-toolbar">
        <BackLink href="/passes">Back to My Passes</BackLink>
        <button type="button" className="af-button af-outline af-button-small" onClick={share}><Share2 size={15} /> Share ticket</button>
      </div>
      <span className="af-kicker af-yellow"><Ticket size={14} /> Your ticket</span>
      <h1>{event?.name || "AFTR experience"}</h1>
      <span className="af-feedback" role="status">{shareMessage}</span>
    </div>
    <div className="af-workflow-split">
      <div className="af-stack">
        <section className="af-panel af-stack" aria-labelledby="ticket-event">
          <div className="af-workflow-event">
            <img src={image} alt="" width={70} height={76} referrerPolicy="no-referrer" />
            <div><h2 id="ticket-event">Event details</h2><ul className="af-ticket-facts">
              {event?.date && <li><CalendarDays size={16} />{event.date}</li>}
              {event?.time && <li><Clock size={16} />{event.time}</li>}
              {event?.venue && <li><MapPin size={16} />{map ? <a href={map} target="_blank" rel="noreferrer">{event.venue} <ArrowUpRight size={13} /></a> : event.venue}</li>}
            </ul></div>
          </div>
        </section>
        <section className="af-panel af-stack" aria-labelledby="ticket-guests">
          <div><h2 id="ticket-guests">Guest details</h2><span className="af-overline">Primary contact</span><strong>{booking.user_name}</strong></div>
          <ul className="af-workflow-list">{booking.tickets.map((item, index) => <li key={index}><span>{item.name}</span><span className="af-admin-tag">×{item.quantity}</span></li>)}</ul>
        </section>
        <details className="af-panel af-ticket-receipt">
          <summary>Booking receipt and terms</summary>
          <div className="af-disclosure-body">
            <dl className="af-ticket-references">
              <div><dt>Booking ID</dt><dd>{booking.id}</dd></div>
              <div><dt>Payment ID</dt><dd>{booking.payment_id}</dd></div>
            </dl>
            {terms.length > 0 && <ul>{terms.map((term, index) => <li key={index}>{term.split(/(\*[^*]+\*)/).map((part, i) => part.startsWith("*") && part.endsWith("*") ? <strong key={i}>{part.slice(1, -1)}</strong> : part)}</li>)}</ul>}
            <div className="af-actions"><Link className="af-button af-outline af-button-small" href="/terms">Terms</Link><Link className="af-button af-outline af-button-small" href="/cancellation-policy">Cancellation policy</Link></div>
          </div>
        </details>
      </div>
      <section className="af-panel af-pass-card af-stack" aria-labelledby="entry-pass">
        <h2 id="entry-pass">Check-in pass</h2>
        <img src={booking.qr} alt="Entry QR" width={216} height={216} />
        <strong>Admit {guests} {guests === 1 ? "guest" : "guests"}</strong>
        <button type="button" className="af-button af-black" onClick={() => dialog.current?.showModal()}><Expand size={16} /> Enlarge QR</button>
      </section>
    </div>
    <dialog ref={dialog} className="af-ticket-dialog af-pass-dialog" aria-labelledby="enlarged-entry-title" onClick={e => { if (e.target === e.currentTarget) dialog.current?.close(); }}>
      <div className="af-ticket-sheet">
        <header className="af-ticket-header"><h2 id="enlarged-entry-title">Check-in pass</h2><button type="button" className="af-button af-button-small af-outline" aria-label="Close QR" onClick={() => dialog.current?.close()}><X size={20} /></button></header>
        <div className="af-pass-enlarged"><img src={booking.qr} alt="Enlarged entry QR" width={350} height={350} /><p>Show this code at the entrance.</p></div>
      </div>
    </dialog>
  </main>;
}
