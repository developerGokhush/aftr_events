"use client";

/* eslint-disable @next/next/no-img-element */
import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, ArrowUpRight, CalendarDays, ChevronDown, ChevronLeft, ChevronRight, Clock, FileText, Mail, MapPin, Phone, Share2, Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import { money } from "@/lib/aftr-model";
import { getEventAvailability, getStartingTicketPrice } from "@/lib/ticket-availability";
import type { loadTicketAvailability } from "@/lib/load-ticket-availability";
import TicketModal from "@/components/TicketModal";
import { LoadError } from "./states";

type Tickets = Awaited<ReturnType<typeof loadTicketAvailability>>;
type Detail = {
  id: string; name: string; date?: string; venue?: string; time?: string; location: string; description?: string;
  host?: string; profile: string; email: string; phone: string; images: string[];
  highlights: string[]; terms: string[]; upcoming: boolean; category?: string;
};

function EventGallery({ images, name }: { images: string[]; name: string }) {
  const [index, setIndex] = useState(0);
  const hasGallery = images.length > 1;
  const changePhoto = (direction: number) => setIndex(current => (current + images.length + direction) % images.length);

  return <figure className="af-event-gallery">
    <div className="af-event-poster">
      <img src={images[index]} alt={index === 0 ? `${name} event artwork` : `${name}, photo ${index + 1}`} fetchPriority={index === 0 ? "high" : "auto"} />
      {hasGallery && <div className="af-gallery-controls">
        <button type="button" className="af-button af-button-small af-outline" aria-label="Previous photo" onClick={() => changePhoto(-1)}><ChevronLeft size={18} /></button>
        <button type="button" className="af-button af-button-small af-outline" aria-label="Next photo" onClick={() => changePhoto(1)}><ChevronRight size={18} /></button>
      </div>}
    </div>
    {hasGallery && <figcaption className="af-gallery-strip">
      <div className="af-gallery-thumbs">{images.map((src, position) => <button type="button" key={`${position}:${src}`} onClick={() => setIndex(position)} aria-label={`View photo ${position + 1}`} aria-pressed={position === index}><img src={src} alt="" loading="lazy" /></button>)}</div>
      <span aria-live="polite">{index + 1} / {images.length}</span>
    </figcaption>}
  </figure>;
}

export function EventDetail({ event, tickets, inventoryError }: { event: Detail; tickets: Tickets; inventoryError: boolean }) {
  const router = useRouter();
  const [shareMessage, setShareMessage] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const availability = getEventAvailability(tickets);
  const startingPrice = getStartingTicketPrice(tickets);
  const canBook = event.upcoming && !inventoryError && tickets.length > 0 && availability !== "sold_out";
  const fillingFast = canBook && availability === "filling_fast";
  const description = event.description?.trim().split(/\r?\n[ \t]*\r?\n+/).filter(paragraph => paragraph.trim()) ?? [];
  const hasContact = Boolean(event.email || event.phone);
  const hasSidebar = event.highlights.length > 0 || hasContact;
  let ticketStatus = "Available";
  if (!event.upcoming) ticketStatus = "Event ended";
  else if (!tickets.length) ticketStatus = "Ticket sales unavailable";
  else if (availability === "sold_out") ticketStatus = "Sold out";
  else if (startingPrice != null) ticketStatus = `From ${money(startingPrice)}`;

  async function shareEvent() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setShareMessage("Link copied.");
    } catch {
      setShareMessage("Copy the event URL from your address bar.");
    }
  }

  return <main className="af-detail">
    <div className="af-wrap af-event-hero">
      <div className="af-event-toolbar">
        <Link href={event.upcoming ? "/events" : "/events?view=past"} className="af-back"><ArrowLeft size={16} /> All experiences</Link>
        <div className="af-event-share">
          <span role="status">{shareMessage}</span>
          <button type="button" className="af-button af-button-small af-outline" onClick={shareEvent}><Share2 size={15} /> Share<span className="sr-only"> event</span></button>
        </div>
      </div>

      <div className="af-event-layout">
        <div className="af-event-copy">
          <div className="af-event-title">
            <span className="af-kicker af-yellow"><Sparkles size={14} aria-hidden="true" /> {event.upcoming ? event.category || "AFTR Experiences" : "Past event"}</span>
            <h1>{event.name}</h1>
            {event.host && <p>Hosted by {event.profile ? <a target="_blank" rel="noreferrer" href={event.profile}>{event.host} <ArrowUpRight size={14} aria-hidden="true" /></a> : <strong>{event.host}</strong>}</p>}
          </div>

          {(event.date || event.time || event.venue) && <dl className="af-event-facts">
            {event.date && <div className="af-event-fact">
              <dt><span className="af-icon-block af-lime" aria-hidden="true"><CalendarDays size={19} /></span>Date</dt>
              <dd>{event.date}</dd>
            </div>}
            {event.time && <div className="af-event-fact">
              <dt><span className="af-icon-block af-lilac" aria-hidden="true"><Clock size={19} /></span>Time</dt>
              <dd>{event.time}</dd>
            </div>}
            {event.venue && <div className="af-event-fact af-event-venue">
              <dt><span className="af-icon-block af-yellow" aria-hidden="true"><MapPin size={19} /></span>Venue</dt>
              <dd>{event.venue}{event.location &&
                <a href={event.location} target="_blank" rel="noreferrer" className="af-venue-link" aria-label={`Get directions to ${event.venue}`}>Directions <ArrowUpRight size={15} aria-hidden="true" /></a>}</dd>
            </div>}
          </dl>}

          {inventoryError ? <LoadError compact title="Ticket availability couldn’t load" /> : <div className="af-event-ticket" data-bookable={canBook}>
            <div>
              <span className="af-overline">Tickets</span>
              <strong>{ticketStatus}</strong>
              {fillingFast && <small>Filling fast</small>}
            </div>
            {canBook && <button type="button" className="af-button af-black" onClick={() => setIsOpen(true)}>Get tickets <ArrowRight size={17} /></button>}
          </div>}
        </div>
        <EventGallery images={event.images} name={event.name} />
      </div>
    </div>

    {(description.length > 0 || hasSidebar || event.terms.length > 0) && <div className="af-event-story">
      <div className="af-wrap af-event-story-inner">
        {(description.length > 0 || hasSidebar) && <div className="af-event-story-grid">
          {description.length > 0 && <section aria-labelledby="event-about" className="af-event-about">
            <h2 id="event-about">About the experience</h2>
            <div className="af-event-description">
              {description.map((paragraph, index) => <p key={index}>{paragraph.trim()}</p>)}
            </div>
          </section>}
          {hasSidebar && <div className="af-event-sidebar">
            {event.highlights.length > 0 && <section aria-labelledby="event-highlights" className="af-event-highlights">
              <h2 id="event-highlights">What to expect</h2>
              <ul>{event.highlights.map((item, i) => <li key={i}>{item}</li>)}</ul>
            </section>}
            {hasContact && <section className="af-event-contact" aria-labelledby="event-contact">
              <h2 id="event-contact">Contact the host</h2>
              <div className="af-event-contact-links">
                {event.email && <a href={`mailto:${event.email}`}><Mail size={16} aria-hidden="true" /> <span>{event.email}</span></a>}
                {event.phone && <a href={`tel:${event.phone.replace(/[^\d+]/g, "")}`}><Phone size={16} aria-hidden="true" /> <span>{event.phone}</span></a>}
              </div>
            </section>}
          </div>}
        </div>}
        {event.terms.length > 0 && <details className="af-event-terms">
          <summary><FileText size={18} aria-hidden="true" /><span>Event terms</span><ChevronDown size={18} aria-hidden="true" /></summary>
          <ul>{event.terms.map((term, i) => <li key={i}>{term.split(/(\*[^*]+\*)/).map((part, index) =>
            part.startsWith("*") && part.endsWith("*") ? <strong key={index}>{part.slice(1, -1)}</strong> : part)}</li>)}</ul>
        </details>}
      </div>
    </div>}

    <TicketModal isOpen={isOpen} eventName={event.name} eventFillingFast={fillingFast} ticketTypes={tickets} onClose={() => setIsOpen(false)} onProceed={selection => {
      sessionStorage.setItem("checkout_tickets", JSON.stringify(selection));
      sessionStorage.setItem("checkout_attempt", crypto.randomUUID());
      setIsOpen(false);
      router.push(`/events/${event.id}/checkout`);
    }} />
  </main>;
}
