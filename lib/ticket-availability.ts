export interface TicketType {
  id: string;
  event_id: string;
  name: string;
  ticket_limit?: number | string | null;
  ticket_value?: number | string | null;
}

export interface BookedTicket {
  id?: string;
  name?: string;
  quantity: number | string;
  ticket_value?: number | string | null;
}

export interface BookingTickets {
  event_id: string;
  tickets: unknown;
}

export function getTicketValue(ticket: TicketType) {
  const value = Number(ticket.ticket_value ?? 1);
  return Number.isInteger(value) && value > 0 ? value : 1;
}

export function calculateAvailability<T extends TicketType>(ticketTypes: T[], bookings: BookingTickets[]) {
  return ticketTypes.map(ticket => {
    const ticketValue = getTicketValue(ticket);
    const sold = bookings.reduce((total, booking) => {
      if (booking.event_id !== ticket.event_id || !Array.isArray(booking.tickets)) return total;
      return total + (booking.tickets as BookedTicket[]).reduce((count, item) => {
        if (!item || (item.id ? item.id !== ticket.id : item.name !== ticket.name)) return count;
        const quantity = Number(item.quantity);
        const bookedValue = Number(item.ticket_value ?? ticketValue);
        const admits = Number.isInteger(bookedValue) && bookedValue > 0 ? bookedValue : ticketValue;
        return count + (Number.isInteger(quantity) && quantity > 0 ? quantity * admits : 0);
      }, 0);
    }, 0);
    // A missing limit means unlimited; zero is an explicit zero-capacity type.
    const limit = ticket.ticket_limit == null ? null : Number(ticket.ticket_limit);
    const remaining = limit === null ? null : Math.max(0, limit - sold);
    const maxQuantity = remaining === null ? null : Math.floor(remaining / ticketValue);
    const soldOut = maxQuantity !== null && maxQuantity < 1;
    const fillingFast = !soldOut && remaining !== null && limit !== null && remaining <= Math.max(4, Math.floor(limit * 0.1));
    return { ...ticket, sold, remaining, maxQuantity, soldOut, fillingFast };
  });
}

export type AvailableTicket = ReturnType<typeof calculateAvailability>[number] & { eventRemaining?: number | null };

export function getEventAvailability(tickets: AvailableTicket[]) {
  if (tickets.length > 0 && tickets.every(ticket => ticket.soldOut)) return "sold_out";
  if (tickets.some(ticket => ticket.eventRemaining != null && ticket.eventRemaining <= 4)) return "filling_fast";
  if (tickets.length === 0 || tickets.some(ticket => ticket.remaining === null)) return "available";
  const capacity = tickets.reduce((total, ticket) => total + Number(ticket.ticket_limit), 0);
  const remaining = tickets.reduce((total, ticket) => total + (ticket.soldOut ? 0 : ticket.remaining ?? 0), 0);
  if (remaining <= Math.max(4, Math.floor(capacity * 0.1))) return "filling_fast";
  return "available";
}

export function getStartingTicketPrice(tickets: { price: number | string; soldOut?: boolean }[]) {
  const prices = tickets.filter(ticket => !ticket.soldOut).map(ticket => Number(ticket.price)).filter(Number.isFinite);
  return prices.length ? Math.min(...prices) : null;
}

export function isStartingTicketFillingFast(tickets: { price: number | string; soldOut?: boolean; fillingFast?: boolean }[]) {
  const price = getStartingTicketPrice(tickets);
  return price !== null && tickets.some(ticket => !ticket.soldOut && Number(ticket.price) === price && ticket.fillingFast);
}

export function validateTicketSelection(
  requested: BookedTicket[],
  available: AvailableTicket[],
) {
  const quantities = new Map<string, number>();
  let admissions = 0;
  for (const item of requested) {
    const ticket = available.find(ticket => item.id ? ticket.id === item.id : ticket.name === item.name);
    const quantity = Number(item.quantity);
    if (!ticket || !Number.isInteger(quantity) || quantity < 1) return "Invalid ticket selection.";
    quantities.set(ticket.id, (quantities.get(ticket.id) ?? 0) + quantity);
    admissions += quantity * getTicketValue(ticket);
    if (ticket.maxQuantity !== null && quantities.get(ticket.id)! > ticket.maxQuantity) {
      return ticket.soldOut ? `${ticket.name} is sold out.` : `Only ${ticket.maxQuantity} ${ticket.name} passes remain.`;
    }
  }
  const eventRemaining = available[0]?.eventRemaining;
  if (eventRemaining != null && admissions > eventRemaining) return `Only ${eventRemaining} places remain for this event.`;
  return null;
}
