import { supabase } from "./supabase";
import { calculateAvailability, getEventAvailability, type BookingTickets, type TicketType } from "./ticket-availability";

export async function loadTicketAvailability(eventIds: string[]) {
  if (eventIds.length === 0) return [];
  const tickets: TicketType[] = [];
  const bookings: BookingTickets[] = [];
  // Paginate both tables so Supabase's row cap cannot silently undercount sales.
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await supabase.from("ticket_types").select("*")
      .in("event_id", eventIds).order("id").range(offset, offset + 999);
    if (error) throw error;
    tickets.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await supabase.from("bookings").select("event_id, tickets")
      .in("event_id", eventIds).order("id").range(offset, offset + 999);
    if (error) throw error;
    bookings.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }
  return calculateAvailability(tickets, bookings);
}

export async function withEventAvailability<T extends { id: string }>(events: T[]) {
  const tickets = await loadTicketAvailability(events.map(event => event.id));
  return events.map(event => ({
    ...event,
    availability: getEventAvailability(tickets.filter(ticket => ticket.event_id === event.id)),
  }));
}
