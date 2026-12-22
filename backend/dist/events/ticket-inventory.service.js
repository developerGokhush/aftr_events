"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.loadTicketAvailability = loadTicketAvailability;
const database_1 = require("../database/database");
const ticket_availability_1 = require("../shared/ticket-availability");
async function loadTicketAvailability(eventIds, { includeUnlisted = false, transaction } = {}) {
    if (eventIds.length === 0)
        return [];
    const db = transaction ?? (0, database_1.postgresPool)();
    const ticketsQuery = () => db.query(`
      SELECT id, event_id, name, price, description, ticket_limit, ticket_value, is_listed
      FROM ticket_types WHERE event_id = ANY($1::uuid[]) ORDER BY id
    `, [eventIds]);
    const bookingsQuery = () => db.query(`
      WITH occupied AS (
        SELECT event_id, tickets FROM bookings WHERE event_id = ANY($1::uuid[])
        ${transaction ? `UNION ALL
        SELECT event_id, snapshot->'tickets' FROM public.aftr_checkout_orders
        WHERE event_id = ANY($1::uuid[]) AND booking_id IS NULL AND hold_until > clock_timestamp()` : ""}
      )
      SELECT b.event_id, jsonb_build_object('id', line->'id', 'name', line->'name',
        'quantity', line->'quantity', 'ticket_value', line->'ticket_value') AS line,
        count(*)::integer AS occurrences
      FROM occupied AS b
      CROSS JOIN LATERAL jsonb_array_elements(
        CASE WHEN jsonb_typeof(b.tickets) = 'array' THEN b.tickets ELSE '[]'::jsonb END
      ) AS line
      WHERE jsonb_typeof(line) = 'object'
      GROUP BY b.event_id, 2
    `, [eventIds]);
    const eventsQuery = () => db.query("SELECT id, selling_limit FROM events WHERE id = ANY($1::uuid[])", [eventIds]);
    const [tickets, bookings, events] = transaction
        ? [await ticketsQuery(), await bookingsQuery(), await eventsQuery()]
        : await Promise.all([ticketsQuery(), bookingsQuery(), eventsQuery()]);
    const inventory = (0, ticket_availability_1.calculateAvailability)(tickets.rows, bookings.rows.map(({ event_id, line, occurrences }) => ({
        event_id, tickets: [line], occurrences,
    })));
    const sales = new Map();
    for (const ticket of inventory)
        sales.set(ticket.event_id, (sales.get(ticket.event_id) ?? 0) + ticket.sold);
    const remaining = new Map(events.rows.filter(event => event.selling_limit != null)
        .map(event => [event.id, Math.max(0, Number(event.selling_limit) - (sales.get(event.id) ?? 0))]));
    return inventory.filter(ticket => includeUnlisted || ticket.is_listed !== false).map(ticket => {
        const eventRemaining = remaining.get(ticket.event_id) ?? null;
        if (eventRemaining == null)
            return { ...ticket, eventRemaining };
        const left = Math.min(ticket.remaining ?? Infinity, eventRemaining);
        const maxQuantity = Math.floor(left / (0, ticket_availability_1.getTicketValue)(ticket));
        return { ...ticket, eventRemaining, remaining: left, maxQuantity, soldOut: maxQuantity < 1, fillingFast: maxQuantity > 0 && (ticket.fillingFast || eventRemaining <= 4) };
    });
}
//# sourceMappingURL=ticket-inventory.service.js.map