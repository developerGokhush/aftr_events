"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowRight, Minus, Plus, X } from "lucide-react";
import { money } from "@/lib/aftr-model";
import type { loadTicketAvailability } from "@/lib/load-ticket-availability";
import { getTicketValue } from "@/lib/ticket-availability";

type Ticket = Awaited<ReturnType<typeof loadTicketAvailability>>[number];
type Quantities = Record<string, number>;

interface TicketModalProps {
  isOpen: boolean;
  ticketTypes: Ticket[];
  eventName: string;
  eventFillingFast?: boolean;
  onClose: () => void;
  onProceed: (tickets: (Ticket & { quantity: number })[]) => void;
}

function selectedQuantity(ticket: Ticket, quantities: Quantities) {
  return ticket.soldOut ? 0 : Math.min(quantities[ticket.id] ?? 0, ticket.maxQuantity ?? Infinity);
}

function selectedAdmissions(tickets: Ticket[], quantities: Quantities) {
  return tickets.reduce((total, ticket) => total + selectedQuantity(ticket, quantities) * getTicketValue(ticket), 0);
}

function canAdd(ticket: Ticket, quantity: number, admissions: number) {
  return !ticket.soldOut && (ticket.maxQuantity == null || quantity < ticket.maxQuantity) &&
    (ticket.eventRemaining == null || admissions + getTicketValue(ticket) <= ticket.eventRemaining);
}

export default function TicketModal({ isOpen, ticketTypes, eventName, eventFillingFast = false, onClose, onProceed }: TicketModalProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [quantities, setQuantities] = useState<Quantities>({});

  useEffect(() => {
    const element = dialog.current;
    if (isOpen && element && !element.open) element.showModal();
    if (!isOpen && element?.open) element.close();
  }, [isOpen]);

  const selection = ticketTypes
    .map(ticket => ({ ...ticket, quantity: selectedQuantity(ticket, quantities) }))
    .filter(ticket => ticket.quantity > 0);
  const totalAmount = selection.reduce((total, ticket) => total + Number(ticket.price) * ticket.quantity, 0);
  const totalTickets = selection.reduce((total, ticket) => total + ticket.quantity, 0);
  const admissions = selectedAdmissions(ticketTypes, quantities);

  function updateQuantity(ticket: Ticket, delta: number) {
    setQuantities(current => {
      const quantity = selectedQuantity(ticket, current);
      if (delta < 0 && quantity === 0) return current;
      if (delta > 0 && !canAdd(ticket, quantity, selectedAdmissions(ticketTypes, current))) return current;
      return { ...current, [ticket.id]: quantity + delta };
    });
  }

  return <dialog ref={dialog} aria-labelledby="ticket-dialog-title" className="af-ticket-dialog"
    onCancel={event => { event.preventDefault(); onClose(); }}
    onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
    <div className="af-ticket-sheet">
      <header className="af-ticket-header">
        <div><h2 id="ticket-dialog-title">Select tickets</h2><p>{eventName}</p></div>
        <button type="button" className="af-button af-button-small af-outline" onClick={onClose} aria-label="Close ticket selection"><X size={20} /></button>
      </header>

      <div className="af-ticket-options">
        {[...ticketTypes].sort((a, b) => Number(a.price) - Number(b.price)).map(ticket => {
          const quantity = selectedQuantity(ticket, quantities);
          const remaining = ticket.remaining;
          return <article className="af-ticket-option" data-selected={quantity > 0} key={ticket.id}>
            <div className="af-ticket-option-title"><h3>{ticket.name}</h3><strong>{money(Number(ticket.price))}</strong></div>
            {ticket.soldOut && <p className="af-ticket-stock">Sold out</p>}
            {(ticket.fillingFast || eventFillingFast) && !ticket.soldOut && remaining != null &&
              <p className="af-ticket-stock">{ticket.fillingFast ? "Filling fast · " : ""}{remaining} {remaining === 1 ? "spot" : "spots"} left</p>}
            {ticket.description && <p className="af-ticket-description">{ticket.description}</p>}
            <div className="af-ticket-quantity">
              <span>Quantity</span>
              <div>
                <button type="button" aria-label={`Remove one ${ticket.name}`} onClick={() => updateQuantity(ticket, -1)} disabled={quantity === 0}><Minus size={17} /></button>
                <output aria-label={`${ticket.name} quantity`}>{quantity}</output>
                <button type="button" aria-label={`Add one ${ticket.name}`} onClick={() => updateQuantity(ticket, 1)} disabled={!canAdd(ticket, quantity, admissions)}><Plus size={17} /></button>
              </div>
            </div>
          </article>;
        })}
      </div>

      <footer className="af-ticket-total">
        <div aria-live="polite"><span className="af-overline">Ticket subtotal</span><strong>{money(totalAmount)}</strong></div>
        <button type="button" className="af-button af-black" disabled={totalTickets === 0} onClick={() => onProceed(selection)}>
          Continue{totalTickets > 0 && ` · ${totalTickets} ${totalTickets === 1 ? "ticket" : "tickets"}`} <ArrowRight size={17} />
        </button>
      </footer>
    </div>
  </dialog>;
}
