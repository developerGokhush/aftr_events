import { aftrDb } from "./aftr-db";
import { calculateAvailability, getEventAvailability, type BookingTickets, type TicketType } from "./ticket-availability";

export async function loadTicketAvailability(eventIds: string[], { includeUnlisted = false } = {}) {
  if (eventIds.length === 0) return [];
  const supabase = aftrDb();
  const tickets: (TicketType & { price: number | string; description?: string; is_listed?: boolean })[] = [];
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
  const { data: events, error } = await supabase.from("events").select("*").in("id", eventIds);
  if (error) throw error;
  const inventory = calculateAvailability(tickets, bookings);
  const remaining = new Map<string, number>();
  for (const event of events ?? []) {
    if (event.selling_limit == null) continue;
    const sold = inventory.filter(ticket => ticket.event_id === event.id).reduce((total, ticket) => total + ticket.sold, 0);
    remaining.set(event.id, Math.max(0, Number(event.selling_limit) - sold));
  }
  return inventory.filter(ticket => includeUnlisted || ticket.is_listed !== false).map(ticket => {
    const eventRemaining = remaining.get(ticket.event_id) ?? null;
    if (eventRemaining == null) return { ...ticket, eventRemaining };
    const left = Math.min(ticket.remaining ?? Infinity, eventRemaining);
    const value = Math.max(1, Number(ticket.ticket_value) || 1);
    const maxQuantity = Math.floor(left / value);
    return { ...ticket, eventRemaining, remaining: left, maxQuantity, soldOut: maxQuantity < 1, fillingFast: maxQuantity > 0 && (ticket.fillingFast || eventRemaining <= 4) };
  });
}

export async function withEventAvailability<T extends { id: string }>(events: T[]) {
  const tickets = await loadTicketAvailability(events.map(event => event.id));
  return events.map(event => ({
    ...event,
    availability: getEventAvailability(tickets.filter(ticket => ticket.event_id === event.id)),
  }));
}
