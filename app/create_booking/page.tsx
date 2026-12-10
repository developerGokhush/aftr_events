"use client";

import { useState, useEffect } from "react";
import { Minus, Plus } from "lucide-react";
import { LoadingArea, SkeletonFields, SkeletonRows } from "@/components/aftr/skeleton";
import { EmptyState, LoadError } from "@/components/aftr/states";
import { money } from "@/lib/aftr-model";
import { supabase } from "@/lib/supabase";

type EventOption = { id: string; name: string; date: string | null };
type TicketOption = { id: string; name: string; price: number | string; is_listed?: boolean };

export default function CreateBooking() {
  const [loadingEvents, setLoadingEvents] = useState(true);
  const [events, setEvents] = useState<EventOption[]>([]);
  const [eventsError, setEventsError] = useState(false);
  const [eventsAttempt, setEventsAttempt] = useState(0);
  const [ticketsAttempt, setTicketsAttempt] = useState(0);
  const [ticketResult, setTicketResult] = useState<{ eventId: string; types: TicketOption[]; error?: boolean }>();
  const [selectedTickets, setSelectedTickets] = useState<{ [key: string]: number }>({});
  
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    event_id: "",
    payment_id: "",
  });

  useEffect(() => {
    const controller = new AbortController();
    async function fetchEvents() {
      try {
        const { data, error } = await supabase.from("events").select("id,name,date").order("created_at", { ascending: false }).abortSignal(controller.signal);
        if (controller.signal.aborted) return;
        if (error) throw error;
        setEvents(data || []);
      } catch {
        if (!controller.signal.aborted) setEventsError(true);
      } finally {
        if (!controller.signal.aborted) setLoadingEvents(false);
      }
    }
    void fetchEvents();
    return () => controller.abort();
  }, [eventsAttempt]);

  useEffect(() => {
    const eventId = formData.event_id;
    if (!eventId) return;
    const controller = new AbortController();
    async function fetchTickets() {
      try {
        const { data, error } = await supabase.from("ticket_types").select("*").eq("event_id", eventId).abortSignal(controller.signal);
        if (controller.signal.aborted) return;
        if (error) throw error;
        setTicketResult({ eventId, types: (data ?? []).filter(ticket => ticket.is_listed !== false) });
      } catch {
        if (!controller.signal.aborted) setTicketResult({ eventId, types: [], error: true });
      }
    }
    void fetchTickets();
    return () => controller.abort();
  }, [formData.event_id, ticketsAttempt]);

  const currentTickets = ticketResult?.eventId === formData.event_id ? ticketResult : undefined;
  const ticketTypes = currentTickets?.types ?? [];

  const handleTicketChange = (ticketId: string, increment: number) => {
    setSelectedTickets(prev => {
      const current = prev[ticketId] || 0;
      const newValue = Math.max(0, current + increment);
      return { ...prev, [ticketId]: newValue };
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccess(false);

    try {
      // Build tickets payload
      const validTickets = ticketTypes
        .filter(t => selectedTickets[t.id] > 0)
        .map(t => ({
          id: t.id,
          name: t.name,
          quantity: selectedTickets[t.id],
          price: Number(t.price),
        }));

      if (validTickets.length === 0) {
        throw new Error("Please select at least one ticket.");
      }
      
      if (!formData.payment_id.trim()) {
        throw new Error("Please enter a valid Payment ID.");
      }

      const payload = {
        manual: true,
        razorpayData: {
          id: formData.payment_id,
        },
        userDetails: {
          name: formData.name,
          email: formData.email,
          phone: formData.phone,
          event_id: formData.event_id,
        },
        tickets: validTickets,
      };

      const res = await fetch("/api/confirm-booking", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Failed to create booking");
      }

      setSuccess(true);
      
      // Reset sensitive/ticket stuff but keep the basic form data
      setFormData(prev => ({
        ...prev,
        payment_id: "",
        name: "",
        email: "",
        phone: ""
      }));
      
      // Reset ticket counts
      const resetCounts: { [key: string]: number } = {};
      ticketTypes.forEach(t => { resetCounts[t.id] = 0; });
      setSelectedTickets(resetCounts);
      
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to record the booking.");
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    if (name === "event_id") { setSelectedTickets({}); setTicketResult(undefined); }
    setFormData(previous => ({ ...previous, [name]: value }));
  };

  const totalSelectedCount = Object.values(selectedTickets).reduce((a, b) => a + b, 0);

  return <form onSubmit={handleSubmit} className="af-form">
    {success && <p role="status" className="af-panel af-feedback">Booking recorded. The guest can find the ticket in My Passes.</p>}
    {error && <p role="alert" className="af-panel af-feedback is-error">{error}</p>}
    <div className="af-workflow-split">
      <div className="af-stack">
        <section className="af-panel af-stack"><h2>Guest details</h2>
          <label>Name<input type="text" name="name" required autoComplete="name" value={formData.name} onChange={handleChange} /></label>
          <label>Email<input type="email" name="email" required autoComplete="email" value={formData.email} onChange={handleChange} /></label>
          <label>Phone<input type="tel" name="phone" required autoComplete="tel" value={formData.phone} onChange={handleChange} /></label>
        </section>
        <section className="af-panel af-stack"><h2>Payment reference</h2>
          <label>Payment ID<input type="text" name="payment_id" required value={formData.payment_id} onChange={handleChange} placeholder="Enter a transaction or cash reference" /></label>
        </section>
      </div>
      <section className="af-panel af-stack"><h2>Event and tickets</h2>
        {loadingEvents ? <LoadingArea label="Loading events for manual booking"><SkeletonFields count={1} /></LoadingArea> :
        eventsError ? <LoadError compact title="Events couldn’t load" onRetry={() => {
          setEventsError(false);
          setLoadingEvents(true);
          setEventsAttempt(attempt => attempt + 1);
        }} /> :
        !events.length ? <EmptyState compact title="No events to book" href="/admin/events/new" label="Create event" /> :
        <div className="af-stack" style={{ gap: 5 }}><label htmlFor="manual-booking-event">Event</label><select id="manual-booking-event" name="event_id" required value={formData.event_id} onChange={handleChange}>
          <option value="">Choose an event</option>
          {events.map(event => <option key={event.id} value={event.id}>{event.name}{event.date && ` (${event.date})`}</option>)}
        </select></div>}
        {ticketTypes.length > 0 && <ul className="af-workflow-list">{ticketTypes.map(ticket => <li key={ticket.id}>
          <span><strong>{ticket.name}</strong><small>{money(Number(ticket.price))}</small></span>
          <div className="af-ticket-quantity af-manual-quantity"><div>
            <button type="button" aria-label={`Remove one ${ticket.name}`} disabled={!selectedTickets[ticket.id]} onClick={() => handleTicketChange(ticket.id, -1)}><Minus size={16} /></button>
            <output aria-label={`${ticket.name} quantity`}>{selectedTickets[ticket.id] || 0}</output>
            <button type="button" aria-label={`Add one ${ticket.name}`} onClick={() => handleTicketChange(ticket.id, 1)}><Plus size={16} /></button>
          </div></div>
        </li>)}</ul>}
        {formData.event_id && (!currentTickets ? <LoadingArea label="Loading ticket tiers"><SkeletonRows count={2} /></LoadingArea> :
          currentTickets.error ? <LoadError compact title="Ticket tiers couldn’t load" onRetry={() => {
            setTicketResult(undefined);
            setTicketsAttempt(attempt => attempt + 1);
          }} /> :
          ticketTypes.length === 0 && <EmptyState compact title="No listed ticket tiers" text="Choose another event or add a ticket tier in the event editor."
            href={`/admin/events/${formData.event_id}`} label="Edit event" />)}
      </section>
    </div>
    <button className="af-button af-black" type="submit" disabled={loading || totalSelectedCount === 0}>
      {loading ? "Recording booking…" : totalSelectedCount ? `Issue ${totalSelectedCount} ${totalSelectedCount === 1 ? "ticket" : "tickets"}` : "Issue tickets"}
    </button>
  </form>;
}
