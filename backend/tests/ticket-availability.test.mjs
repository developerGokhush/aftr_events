import assert from "node:assert/strict";
import { test } from "node:test";
import { calculateAvailability, getEventAvailability, getStartingTicketPrice, isStartingTicketFillingFast, validateTicketSelection } from "../dist/shared/ticket-availability.js";

const solo = { id: "solo", event_id: "event", name: "Solo", ticket_limit: 2, ticket_value: 1 };
const couple = { id: "couple", event_id: "event", name: "Couple", ticket_limit: "4", ticket_value: "2" };
const booking = tickets => ({ event_id: "event", tickets });

test("a two-person pass counts quantity times ticket_value", () => {
  const [ticket] = calculateAvailability([couple], [booking([{ id: "couple", quantity: 1 }])]);
  assert.equal(ticket.sold, 2);
  assert.equal(ticket.remaining, 2);
  assert.equal(ticket.maxQuantity, 1);
  assert.equal(ticket.soldOut, false);
});

test("one sold-out type makes a single-type event sold out", () => {
  const tickets = calculateAvailability([solo], [booking([{ id: "solo", quantity: 2 }])]);
  assert.equal(getEventAvailability(tickets), "sold_out");
});

test("few remaining slots is filling fast; all types sold out is sold out", () => {
  const bookings = [booking([{ id: "solo", quantity: 2 }])];
  assert.equal(getEventAvailability(calculateAvailability([solo, couple], bookings)), "filling_fast");
  bookings.push(booking([{ id: "couple", quantity: 2 }]));
  assert.equal(getEventAvailability(calculateAvailability([solo, couple], bookings)), "sold_out");
});

test("a sold-out tier alone does not make a well-stocked event filling fast", () => {
  const tickets = calculateAvailability([solo, { ...couple, ticket_limit: 100 }], [booking([{ id: "solo", quantity: 2 }])]);
  assert.equal(getEventAvailability(tickets), "available");
});

test("filling fast starts at ten percent remaining, with a minimum of four slots", () => {
  for (const [limit, sold, expected] of [[100, 89, false], [100, 90, true], [20, 15, false], [20, 16, true], [101, 90, false], [101, 91, true]]) {
    const tickets = calculateAvailability([{ ...solo, ticket_limit: limit }], [booking([{ id: "solo", quantity: sold }])]);
    assert.equal(tickets[0].fillingFast, expected);
    assert.equal(getEventAvailability(tickets), expected ? "filling_fast" : "available");
  }
});

test("event scarcity uses total remaining capacity, not only one low-stock tier", () => {
  const tickets = calculateAvailability([{ ...solo, ticket_limit: 100 }, { ...couple, ticket_limit: 100 }], [booking([{ id: "solo", quantity: 98 }])]);
  assert.equal(tickets[0].fillingFast, true);
  assert.equal(getEventAvailability(tickets), "available");
  const unlimited = calculateAvailability([{ ...solo, ticket_limit: null }], []);
  assert.equal(unlimited[0].fillingFast, false);
  assert.equal(getEventAvailability([...tickets, ...unlimited]), "available");
});

test("starting price skips sold-out tiers and preserves decimal and zero prices", () => {
  assert.equal(getStartingTicketPrice([{ price: 129, soldOut: true }, { price: "199.50", soldOut: false }, { price: 299 }]), 199.5);
  assert.equal(getStartingTicketPrice([{ price: 129, soldOut: true }]), null);
  assert.equal(getStartingTicketPrice([{ price: 0 }]), 0);
  assert.equal(getStartingTicketPrice([]), null);
});

test("starting ticket scarcity follows the cheapest available tier, independently of event scarcity", () => {
  const tickets = calculateAvailability([
    { ...solo, price: 129, ticket_limit: 100 },
    { ...couple, price: 299, ticket_limit: 100 },
  ], [booking([{ id: "solo", quantity: 90 }])]);
  assert.equal(getEventAvailability(tickets), "available");
  assert.equal(isStartingTicketFillingFast(tickets), true);
  assert.equal(isStartingTicketFillingFast([{ ...tickets[0], soldOut: true }, tickets[1]]), false);
  assert.equal(isStartingTicketFillingFast([{ ...tickets[0], fillingFast: false }, { ...tickets[1], fillingFast: true }]), false);
  assert.equal(isStartingTicketFillingFast([]), false);
});

test("legacy name-only bookings match within their event; IDs take priority", () => {
  const tickets = calculateAvailability([solo], [
    booking([{ name: "Solo", quantity: "1" }]),
    { event_id: "other", tickets: [{ id: "solo", quantity: 10 }] },
    booking([{ id: "other", name: "Solo", quantity: 10 }]),
  ]);
  assert.equal(tickets[0].sold, 1);
});

test("zero limits sell out, missing limits remain unlimited", () => {
  assert.equal(calculateAvailability([{ ...solo, ticket_limit: 0 }], [])[0].soldOut, true);
  const [ticket] = calculateAvailability([{ ...solo, ticket_limit: null }], []);
  assert.equal(ticket.maxQuantity, null);
  assert.equal(ticket.soldOut, false);
  assert.equal(getEventAvailability([]), "available");
});

test("a pass must fit in the remaining capacity", () => {
  const [ticket] = calculateAvailability([{ ...couple, ticket_limit: 3 }], [booking([{ id: "couple", quantity: 1 }])]);
  assert.equal(ticket.remaining, 1);
  assert.equal(ticket.soldOut, true);
});

test("selection validation rejects over-limit, duplicate, invalid and unknown requests", () => {
  const available = calculateAvailability([couple], [booking([{ id: "couple", quantity: 1 }])]);
  assert.equal(validateTicketSelection([{ id: "couple", quantity: 1 }], available), null);
  for (const requested of [
    [{ id: "couple", quantity: 2 }],
    [{ id: "couple", quantity: 1 }, { id: "couple", quantity: 1 }],
    [{ id: "couple", quantity: -1 }],
    [{ id: "couple", quantity: 0.5 }],
    [{ id: "missing", quantity: 1 }],
  ]) assert.ok(validateTicketSelection(requested, available));
});

test("malformed bookings do not corrupt sales counts; missing ticket_value defaults to one", () => {
  const [ticket] = calculateAvailability([{ ...solo, ticket_value: null }], [
    booking(null), booking([null, { id: "solo", quantity: -2 }, { id: "solo", quantity: "bad" }, { id: "solo", quantity: 1 }]),
  ]);
  assert.equal(ticket.sold, 1);
});

test("recorded admits-per-pass survives a later ticket tier edit", () => {
  const [ticket] = calculateAvailability([{ ...solo, ticket_value: 3, ticket_limit: 10 }], [
    booking([{ id: "solo", quantity: 2, ticket_value: 1 }]),
  ]);
  assert.equal(ticket.sold, 2);
  assert.equal(ticket.maxQuantity, 2);
});

test("grouped rows retain stored admission quantities and legacy tier names", () => {
  const [ticket] = calculateAvailability([{ ...solo, ticket_value: 3, ticket_limit: 40 }], [
    { ...booking([{ id: solo.id, quantity: "2", ticket_value: "2" }]), occurrences: 3 },
    { ...booking([{ name: solo.name, quantity: 1 }]), occurrences: 2 },
    { ...booking([{ id: "different", name: solo.name, quantity: 10 }]), occurrences: 2 },
  ]);
  assert.equal(ticket.sold, 18);
  assert.equal(ticket.remaining, 22);
});

test("individual tiers can fit while the combined selection exceeds the event capacity", () => {
  const available = calculateAvailability([{ ...solo, ticket_limit: 10 }, { ...couple, ticket_limit: 10 }], [])
    .map(ticket => ({ ...ticket, eventRemaining: 3 }));
  assert.equal(validateTicketSelection([{ id: "solo", quantity: 1 }, { id: "couple", quantity: 1 }], available), null);
  assert.equal(validateTicketSelection([{ id: "solo", quantity: 2 }, { id: "couple", quantity: 1 }], available), "Only 3 places remain for this event.");
});
