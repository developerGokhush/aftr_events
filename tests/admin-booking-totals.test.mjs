import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import ts from "typescript";

const source = readFileSync(new URL("../lib/admin-booking-totals.ts", import.meta.url), "utf8");
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } });
const { getCollectedTotal, loadEventRows, summarizeEventBookings } = await import(
  `data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`
);

test("scanning a booking counts all of its purchased passes once", () => {
  const bookings = [
    { id: "one", payment_id: "pay_one", tickets: [{ quantity: "2", price: "100.25", ticket_value: 2 }, { quantity: 1, price: 99 }] },
    { id: "two", payment_id: "pay_two", tickets: [{ quantity: 4, price: 250 }] },
  ];
  const result = summarizeEventBookings(bookings, new Set(["one", "one", "missing"]));
  assert.equal(result.sold, 7);
  assert.equal(result.scannedTickets, 3);
  assert.equal(result.payments[0].subtotal, 29950);
  assert.equal(summarizeEventBookings(bookings, null).scannedTickets, null);
});

test("reads the full event even when the API returns fewer rows per page", async () => {
  const rows = [{ id: "1" }, { id: "2" }, { id: "3" }];
  const result = await loadEventRows(async after => ({
    data: rows.filter(row => !after || row.id > after).slice(0, 2), error: null,
  }));
  assert.deepEqual(result, rows);
  assert.equal(await loadEventRows(async () => ({ data: null, error: new Error("Unavailable") })), null);
});

test("verified amounts override subtotals and duplicate payment references are counted once", async () => {
  const payments = [
    { reference: "pay_one", subtotal: 20000 },
    { reference: "pay_one", subtotal: 20000 },
    { reference: "pay_two", subtotal: 29950 },
    { reference: "cash", subtotal: 7000 },
    { reference: "pay_uncaptured", subtotal: 1500 },
    { reference: "pay_unknown", subtotal: null },
  ];
  const checked = [];
  const result = await getCollectedTotal(payments, async reference => {
    checked.push(reference);
    return new Map([["pay_one", 21500], ["pay_uncaptured", 0]]).get(reference) ?? null;
  });
  assert.deepEqual(result, { amount: 58450, estimated: true, incomplete: true });
  assert.deepEqual(checked, ["pay_one", "pay_two", "pay_uncaptured", "pay_unknown"]);
  assert.deepEqual(await getCollectedTotal([]), { amount: 0, estimated: false, incomplete: false });
  assert.deepEqual(await getCollectedTotal([payments[5]]), { amount: null, estimated: false, incomplete: true });
});

test("fully discounted bookings count as tickets without revenue", async () => {
  const reference = `free_${"a".repeat(64)}`;
  const { sold, payments } = summarizeEventBookings([
    { id: "complimentary", payment_id: reference, tickets: [{ quantity: 2, price: 199 }] },
  ], new Set());
  assert.equal(sold, 2);
  assert.deepEqual(await getCollectedTotal(payments), { amount: 0, estimated: false, incomplete: false });
});
