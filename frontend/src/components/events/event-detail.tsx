"use client";

import { useRef, useState } from "react";
import { ArrowRight, ArrowUpRight, CalendarDays, Check, ChevronLeft, ChevronRight, Clock, FileText, Mail, MapPin, Phone, Plus, Share2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { BackLink } from "@/components/ui/back-link";
import { money } from "@/shared/aftr-model";
import { getEventAvailability, getStartingTicketPrice } from "@/shared/ticket-availability";
import type { EventDetail as EventDetails, EventTicket } from "@/shared/contracts/aftr-api";
import TicketModal from "@/components/events/ticket-modal";
import { LoadError } from "@/components/ui/states";
import { AnimatedNumber } from "@/components/motion/animated-number";
import { MediaImage } from "@/components/ui/media-image";

function EventGallery({ images, name }: { images: string[]; name: string }) {
  const [index, setIndex] = useState(0);
  const hasGallery = images.length > 1;
  const changePhoto = (direction: number) => setIndex(current => (current + images.length + direction) % images.length);

  return <figure className="af-event-gallery" data-af-scroll-frame="">
    <div className="af-event-poster" data-af-shared-destination="" data-af-scroll-media="from-left">
      <MediaImage key={index} src={images[index]} alt={index === 0 ? `${name} event artwork` : `${name}, photo ${index + 1}`} fill
        sizes="(max-width: 850px) 94vw, (max-width: 1328px) 51vw, 650px" loading="eager" fetchPriority={index === 0 ? "high" : "auto"} />
      {hasGallery && <div className="af-gallery-controls">
        <button type="button" className="af-button af-button-small af-outline" aria-label="Previous photo" onClick={() => changePhoto(-1)}><ChevronLeft size={18} /></button>
        <button type="button" className="af-button af-button-small af-outline" aria-label="Next photo" onClick={() => changePhoto(1)}><ChevronRight size={18} /></button>
      </div>}
    </div>
    {hasGallery && <figcaption className="af-gallery-strip">
      <div className="af-gallery-thumbs">{images.map((src, position) => <button type="button" key={`${position}:${src}`} onClick={() => setIndex(position)} aria-label={`View photo ${position + 1}`} aria-pressed={position === index}><MediaImage src={src} alt="" width={44} height={44} /></button>)}</div>
      <span aria-live="polite"><AnimatedNumber value={index + 1} /> / {images.length}</span>
    </figcaption>}
  </figure>;
}

export function EventDetail({ event, tickets, inventoryError, preview = false }: { event: EventDetails; tickets: EventTicket[]; inventoryError: boolean; preview?: boolean }) {
  const router = useRouter();
  const [shareMessage, setShareMessage] = useState("");
  const copied = shareMessage === "Link copied.";
  const [isOpen, setIsOpen] = useState(false);
  const ticketTrigger = useRef<HTMLButtonElement>(null);
  const availability = getEventAvailability(tickets);
  const startingPrice = getStartingTicketPrice(tickets);
  const canBook = !preview && event.upcoming && !inventoryError && tickets.length > 0 && availability !== "sold_out";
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
        {preview ? <BackLink href={`/admin/events/${event.id}`}>Back to event editor</BackLink> : <BackLink href={event.upcoming ? "/events" : "/events?view=past"}>{event.upcoming ? "Back to experiences" : "Back to past events"}</BackLink>}
        {preview ? <span className="af-overline">Organizer preview</span> : <div className="af-event-share">
          <span role="status">{shareMessage}</span>
          <button type="button" className="af-expand-action" aria-label="Share event" onClick={shareEvent}>
            <span className="af-expand-surface" aria-hidden="true">
              <span className="af-morph-icon" data-active={copied}><Share2 size={16} /><Check size={16} /></span>
              <span className="af-expand-label">Share</span>
            </span>
          </button>
        </div>}
      </div>

      <div className="af-event-layout">
        <div className="af-event-copy">
          <div className="af-event-title">
            <span className="af-kicker af-yellow" data-af-scroll="quiet">{preview || event.upcoming ? event.category || "AFTR Experiences" : "Past event"}</span>
            <h1 data-af-scroll="heading">{event.name}</h1>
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

          {!preview && (inventoryError ? <LoadError compact title="Ticket availability couldn’t load" /> : <div className="af-event-ticket" data-bookable={canBook}>
            <div>
              <span className="af-overline">Tickets</span>
              <strong>{ticketStatus}</strong>
              {fillingFast && <small>Filling fast</small>}
            </div>
            {canBook && <button ref={ticketTrigger} type="button" className="af-button af-black" onClick={() => setIsOpen(true)}>Get tickets <ArrowRight size={17} /></button>}
          </div>)}
        </div>
        <EventGallery images={event.images} name={event.name} />
      </div>
    </div>

    {(description.length > 0 || hasSidebar || event.terms.length > 0) && <div className="af-event-story">
      <div className="af-wrap af-event-story-inner">
        {(description.length > 0 || hasSidebar) && <div className="af-event-story-grid" data-af-scroll-story={!preview && description.length > 0 && hasSidebar ? "" : undefined}>
          {description.length > 0 && <section aria-labelledby="event-about" className="af-event-about">
            <h2 id="event-about" data-af-scroll="heading">About the experience</h2>
            <div className="af-event-description">
              {description.map((paragraph, index) => <p key={index} data-af-scroll="copy">{paragraph.trim()}</p>)}
            </div>
          </section>}
          {hasSidebar && <div className="af-event-sidebar">
            {event.highlights.length > 0 && <section aria-labelledby="event-highlights" className="af-event-highlights">
              <h2 id="event-highlights" data-af-scroll="quiet">What to expect</h2>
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
          <summary><FileText size={18} aria-hidden="true" /><span>Event terms</span><Plus className="af-disclosure-plus" size={18} aria-hidden="true" /></summary>
          <div className="af-disclosure-body"><ul>{event.terms.map((term, i) => <li key={i}>{term.split(/(\*[^*]+\*)/).map((part, index) =>
            part.startsWith("*") && part.endsWith("*") ? <strong key={index}>{part.slice(1, -1)}</strong> : part)}</li>)}</ul></div>
        </details>}
      </div>
    </div>}

    {!preview && <TicketModal isOpen={isOpen} trigger={ticketTrigger} eventName={event.name} eventFillingFast={fillingFast} ticketTypes={tickets} onClose={() => setIsOpen(false)} onProceed={selection => {
      sessionStorage.setItem("checkout_tickets", JSON.stringify(selection));
      sessionStorage.setItem("checkout_attempt", crypto.randomUUID());
      setIsOpen(false);
      router.push(`/events/${event.id}/checkout`);
    }} />}
  </main>;
}
