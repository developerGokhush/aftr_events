import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { test } from "node:test";
import ts from "typescript";

const require = createRequire(import.meta.url);
const source = readFileSync(new URL("../lib/reminders.ts", import.meta.url), "utf8");
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } });
const compiled = outputText.replace('"markdown-it"', JSON.stringify(pathToFileURL(require.resolve("markdown-it")).href));
const { parseManualRecipients, buildReminderRecipients, renderReminder, validateDraft } = await import(`data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`);
const event = { name: "AFTR Run", date: "6 Dec", time: "07:00 AM", venue: "True Black", location: "https://maps.example.com/venue" };
const booking = { id: "booking-1", user_name: "Asha", user_email: "asha@example.com", tickets: [{ name: "Entry", quantity: 2 }] };
const base = { eventId: "11111111-1111-4111-8111-111111111111", includeBookings: true, manualRecipients: "", subject: "{{name}}: {{event_name}}", body: "Hi {{name}}!\n\n**{{venue}}** at {{time}}. [Ticket]({{booking_url}})", assetIds: [] };
const recipients = draft => buildReminderRecipients(event, [booking], draft || base, "https://example.com");

test("manual recipients accept names and deduplicate addresses case-insensitively", () => {
  assert.deepEqual(parseManualRecipients("Sam <SAM@example.com>\nsam@example.com;other@example.com"), [{ email: "sam@example.com", name: "" }, { email: "other@example.com", name: "" }]);
  assert.throws(() => parseManualRecipients("invalid"));
  assert.throws(() => parseManualRecipients("a@example.com\nBcc: victim@example.com"));
});

test("separate bookings at one email remain separate, with no extra duplicate manual email", () => {
  const result = buildReminderRecipients(event, [booking, { ...booking, id: "booking-2" }], { ...base, manualRecipients: "asha@example.com;New Guest <new@example.com>" }, "https://example.com");
  assert.equal(result.length, 3);
  assert.deepEqual(result.slice(0, 2).map(item => item.key), ["booking-1", "booking-2"]);
  assert.equal(result[2].values.name, "New Guest");
});

test("manual addresses match all their event bookings even when all-bookings is off", () => {
  const result = recipients({ ...base, includeBookings: false, manualRecipients: "asha@example.com" });
  assert.equal(result[0].values.booking_id, "booking-1");
  assert.equal(result[0].values.booking_url, "https://example.com/bookings/booking-1");
  assert.equal(result[0].values.tickets, "2x Entry");
  assert.throws(() => recipients({ ...base, includeBookings: false }));
});

test("renders personalized subject, Markdown and dynamic links", () => {
  const result = renderReminder(base, recipients()[0], []);
  assert.equal(result.subject, "Asha: AFTR Run");
  assert.match(result.html, /<strong>True Black<\/strong>/);
  assert.match(result.html, /href="https:\/\/example.com\/bookings\/booking-1"/);
  assert.deepEqual(result.missing, []);
});

test("unknown fields and missing booking fields on unmatched manual addresses block sending", () => {
  const manual = recipients({ ...base, includeBookings: false, manualRecipients: "new@example.com" })[0];
  const result = renderReminder({ subject: "{{booking_id}}", body: "{{unknown}}" }, manual, []);
  assert.deepEqual(result.missing, ["booking_id", "Unknown field: unknown"]);
});

test("raw HTML, injected recipient Markdown and dangerous URLs cannot become executable HTML", () => {
  const recipient = { ...recipients()[0], values: { ...recipients()[0].values, name: '<img src=x onerror=alert(1)> **bad**', location: 'javascript:alert(1)' } };
  const result = renderReminder({ subject: "Safe", body: "{{name}}\n<script>alert(1)</script>\n[Map]({{location}})" }, recipient, []);
  assert.ok(!result.html.includes("<script>"));
  assert.ok(!result.html.includes("<img src=x"));
  assert.ok(!result.html.includes("<strong>bad</strong>"));
  assert.ok(!result.html.includes('href="javascript:'));
});

test("inline images reference only uploaded images by CID", () => {
  const id = "22222222-2222-4222-8222-222222222222";
  const asset = { id, name: "map.png", size: 42, mime: "image/png" };
  const result = renderReminder({ subject: "Map", body: `![Venue](attachment:${id})` }, recipients()[0], [asset]);
  assert.match(result.html, new RegExp(`src="cid:${id}@aftr"`));
  assert.deepEqual(result.inlineIds, [id]);
  assert.deepEqual(result.missing, []);
  assert.equal(renderReminder({ subject: "Map", body: `![Venue](attachment:${id})` }, recipients()[0], []).missing.length, 1);
  assert.equal(renderReminder({ subject: "Map", body: `![Venue](attachment:${id})` }, recipients()[0], [{ ...asset, mime: "application/pdf" }]).missing.length, 1);
});

test("subject header injection and invalid drafts are rejected", () => {
  assert.deepEqual(validateDraft(base), base);
  for (const patch of [{ subject: "hello\nBcc: victim@example.com" }, { eventId: "wrong" }, { assetIds: ["bad"] }, { body: "" }, { manualRecipients: "wrong" }]) assert.throws(() => validateDraft({ ...base, ...patch }));
  const recipient = { ...recipients()[0], values: { ...recipients()[0].values, name: "Asha\r\nBcc: victim@example.com" } };
  assert.ok(renderReminder(base, recipient, []).missing.includes("Invalid personalized subject"));
});
