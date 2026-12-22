"use client";

/* eslint-disable @next/next/no-img-element */
import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, ChevronLeft, ChevronRight, Share2 } from "lucide-react";
import { LoadingArea, SkeletonQr } from "@/components/ui/skeleton";
import { customerLoginPath } from "@/shared/customer-paths";
import { EmptyState, LoadError } from "@/components/ui/states";

interface SuccessViewProps {
  bookingIds: string[];
  tickets: { name: string; quantity: number }[];
}

function BookingQr({ id }: { id: string }) {
  const [ticket, setTicket] = useState<{ qr: string } | { missing: boolean; signIn?: boolean }>();
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/booking-pass/${encodeURIComponent(id)}`, { cache: "no-store", signal: controller.signal })
      .then(async response => {
        if (response.status === 401) return { missing: false, signIn: true };
        if (response.status === 404) return { missing: true };
        if (!response.ok) throw new Error("Ticket QR unavailable.");
        const { qr } = await response.json();
        if (typeof qr !== "string" || !qr) throw new Error("Ticket QR missing.");
        return { qr };
      })
      .then(result => { if (!controller.signal.aborted) setTicket(result); })
      .catch(() => { if (!controller.signal.aborted) setTicket({ missing: false }); });
    return () => controller.abort();
  }, [id, attempt]);

  if (!ticket) return <LoadingArea label="Loading your ticket QR"><SkeletonQr /></LoadingArea>;
  if ("qr" in ticket) return <img src={ticket.qr} alt="Ticket booking QR" width={170} height={170} />;
  if (ticket.signIn) return <EmptyState compact title="Sign in to open your ticket" href={customerLoginPath(`/bookings/${id}`)} label="Sign in" />;
  if (ticket.missing) return <EmptyState compact title="Ticket not found" text="Check My Passes for your confirmed booking." href="/passes" label="My Passes" />;
  return <LoadError compact title="Your ticket QR couldn’t load"
    onRetry={() => { setTicket(undefined); setAttempt(count => count + 1); }} />;
}

export default function SuccessView({ bookingIds, tickets }: SuccessViewProps) {
  const [index, setIndex] = useState(0);
  const [message, setMessage] = useState("");
  const id = bookingIds[index];
  const ticketLink = `/bookings/${id}`;
  const move = (step: number) => setIndex((index + bookingIds.length + step) % bookingIds.length);

  return <main className="af-wrap af-section af-stack">
    <div className="af-workflow-heading" data-af-scroll-workflow=""><span className="af-kicker af-lime"><Check size={15} /> Confirmed</span>
      <h1>Booking confirmed</h1><p>Open your ticket to find your check-in QR and booking details.</p>
    </div>
    <section className="af-panel af-stack af-confirmation">
      <h2>{bookingIds.length > 1 ? `Booking ${index + 1} of ${bookingIds.length}` : "Your ticket"}</h2>
      <div className="af-confirmation-qr">
        {bookingIds.length > 1 && <button type="button" className="af-button af-outline af-button-small" onClick={() => move(-1)} aria-label="Previous ticket"><ChevronLeft size={17} /></button>}
        <BookingQr key={id} id={id} />
        {bookingIds.length > 1 && <button type="button" className="af-button af-outline af-button-small" onClick={() => move(1)} aria-label="Next ticket"><ChevronRight size={17} /></button>}
      </div>
      {tickets.length > 0 && <ul className="af-workflow-list">{tickets.map((ticket, i) => <li key={i}><span>{ticket.name}</span><strong>×{ticket.quantity}</strong></li>)}</ul>}
      <div className="af-actions">
        <Link className="af-button af-black" href={ticketLink}>Open ticket <ArrowRight size={17} /></Link>
        <button type="button" className="af-button af-outline" onClick={async () => {
          try { await navigator.clipboard.writeText(new URL(ticketLink, window.location.origin).href); setMessage("Ticket link copied."); }
          catch { setMessage("Open the ticket to copy its URL."); }
        }}><Share2 size={15} /> Copy link</button>
      </div>
      <p className="af-feedback" role="status">{message}</p>
    </section>
    <Link className="af-text-link" href="/events">Explore more events <ArrowRight size={15} /></Link>
  </main>;
}
