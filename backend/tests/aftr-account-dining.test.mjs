import assert from "node:assert/strict";
import { test } from "node:test";
import { parseDiningAmount, parseDiningTime } from "../dist/shared/aftr-dining.js";
import { getDiningPayment, validateDiningPayment } from "../dist/dining/dining-payments.service.js";

test("dining requests use Hyderabad time and valid amounts in paise", () => {
  const now = Date.parse("2026-12-09T14:00:00Z");
  assert.equal(parseDiningTime("2026-12-09", "20:00", now), "2026-12-09T14:30:00.000Z");
  assert.equal(parseDiningTime("2026-12-09", "19:30", now), null);
  assert.equal(parseDiningTime("2027-02-29", "12:00", now), null);
  assert.equal(parseDiningTime("2027-12-09", "19:30", now), null);
  assert.equal(parseDiningAmount(""), 0);
  assert.equal(parseDiningAmount("210.05"), 21005);
  assert.equal(parseDiningAmount("0.99"), null);
  assert.equal(parseDiningAmount("1.001"), null);
});

const booking = { id: "243acd5e-62b9-4849-ba24-1504e6304c70", amount_due: 25000, payment_link_id: null, starts_at: "2099-09-09T15:00:00Z" };
const link = { id: "plink_example", reference_id: booking.id, short_url: "https://rzp.io/i/example", amount: 25000, amount_paid: 25000, currency: "INR", status: "paid" };

test("confirmation requires the reservation’s verified payment, currency and full amount", () => {
  assert.deepEqual(validateDiningPayment(booking, link), { id: link.id, href: link.short_url, paid: true, payable: false });
  for (const mismatch of [{ reference_id: "other" }, { amount: 1 }, { currency: "USD" }, { short_url: "https://rzp.io.example.org/i/foo" }, { short_url: "invalid" }]) {
    assert.equal(validateDiningPayment(booking, { ...link, ...mismatch }), null);
  }
  assert.equal(validateDiningPayment(booking, { ...link, amount_paid: 1 }).paid, false);
  assert.equal(validateDiningPayment(booking, { ...link, status: "created", amount_paid: 0 }).payable, true);
});

test("a failed create can recover the original link by reservation reference", async t => {
  const keyName = "RAZORPAY_KEY_ID";
  const secretName = "RAZORPAY_KEY_SECRET";
  const original = [process.env[keyName], process.env[secretName]];
  process.env[keyName] = "test-key";
  process.env[secretName] = "test-secret";
  t.after(() => [keyName, secretName].forEach((name, index) => {
    if (original[index] === undefined) delete process.env[name];
    else process.env[name] = original[index];
  }));
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url, options) => {
    calls.push({ url, method: options.method });
    if (options.method === "POST") return new Response(null, { status: 400 });
    return Response.json({ payment_links: calls.length === 1 ? [] : [link] });
  });
  assert.deepEqual(await getDiningPayment(booking, true), link);
  assert.deepEqual(calls.map(call => call.method), ["GET", "POST", "GET"]);
  assert.equal(new URL(calls[0].url).searchParams.get("reference_id"), booking.id);
});
