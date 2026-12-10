import MarkdownIt from "markdown-it";

export const REMINDER_FIELDS = ["name", "email", "booking_id", "booking_url", "tickets", "event_name", "date", "time", "venue", "location"] as const;
export type ReminderValues = Record<(typeof REMINDER_FIELDS)[number], string>;
export interface ReminderRecipient { key: string; email: string; values: ReminderValues }
export interface ReminderAsset { id: string; name: string; mime: string; size: number; path?: string }
export interface ReminderDraft {
  eventId: string;
  includeBookings: boolean;
  manualRecipients: string;
  subject: string;
  body: string;
  assetIds: string[];
}
export const MAX_FILE_BYTES = 3 * 1024 * 1024;
export const MAX_TOTAL_BYTES = 10 * 1024 * 1024;
export const emailPattern = /^[^\s<>@,;]+@[^\s<>@,;]+\.[^\s<>@,;]+$/;
export const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface ReminderEvent { name: string; date: string | null; time: string | null; venue: string | null; location: string | null }
export interface ReminderBooking { id: string; user_name: string; user_email: string; tickets: { name: string; quantity: number }[] }

export function buildReminderRecipients(event: ReminderEvent, bookings: ReminderBooking[], draft: Pick<ReminderDraft, "manualRecipients" | "includeBookings">, origin: string) {
  const manual = parseManualRecipients(draft.manualRecipients);
  if (!/^https?:\/\//.test(origin)) throw new Error("REMINDER_APP_URL must be an HTTP(S) URL.");
  const values: ReminderValues = { name: "", email: "", booking_id: "", booking_url: "", tickets: "", event_name: event.name ?? "", date: event.date ?? "", time: event.time ?? "", venue: event.venue ?? "", location: event.location ?? "" };
  const selected = bookings.filter(booking => draft.includeBookings || manual.some(recipient => recipient.email === booking.user_email?.trim().toLowerCase()));
  const recipients: ReminderRecipient[] = selected.map(booking => {
    const email = booking.user_email?.trim().toLowerCase() ?? "";
    if (!emailPattern.test(email)) throw new Error(`Booking ${booking.id} has an invalid email address.`);
    return { key: booking.id, email, values: { ...values, name: booking.user_name ?? "", email, booking_id: booking.id, booking_url: `${origin.replace(/\/$/, "")}/bookings/${booking.id}`, tickets: Array.isArray(booking.tickets) ? booking.tickets.map(ticket => `${ticket.quantity}x ${ticket.name}`).join(", ") : "" } };
  });
  for (const recipient of manual) {
    if (selected.some(booking => booking.user_email?.trim().toLowerCase() === recipient.email)) continue;
    recipients.push({ key: `manual:${recipient.email}`, email: recipient.email, values: { ...values, name: recipient.name || "there", email: recipient.email } });
  }
  if (!recipients.length) throw new Error("No recipients selected.");
  if (recipients.length > 2000) throw new Error("Split this reminder into groups of at most 2,000 bookings/addresses.");
  return recipients;
}

export function parseManualRecipients(input: string) {
  const result = new Map<string, { email: string; name: string }>();
  for (const line of input.split(/[\n;,]+/).map(line => line.trim()).filter(Boolean)) {
    const match = line.match(/^(.*?)\s*<([^<>]+)>$/);
    const email = (match ? match[2] : line).trim().toLowerCase();
    const name = match ? match[1].trim() : "";
    if (!emailPattern.test(email) || email.length > 254 || name.length > 200) throw new Error(`Invalid recipient: ${line.slice(0, 100)}`);
    result.set(email, { email, name });
  }
  if (result.size > 500) throw new Error("A reminder can contain at most 500 manual addresses.");
  return [...result.values()];
}

export function validateDraft(input: unknown): ReminderDraft {
  if (!input || typeof input !== "object") throw new Error("Invalid reminder.");
  const draft = input as Record<string, unknown>;
  if (typeof draft.eventId !== "string" || !uuidPattern.test(draft.eventId)) throw new Error("Select an event.");
  if (typeof draft.subject !== "string" || !draft.subject.trim() || draft.subject.length > 300 || /[\r\n]/.test(draft.subject)) throw new Error("Enter a subject of 1-300 characters without line breaks.");
  if (typeof draft.body !== "string" || !draft.body.trim() || draft.body.length > 30000) throw new Error("Enter an email body of 1-30,000 characters.");
  if (typeof draft.manualRecipients !== "string" || draft.manualRecipients.length > 50000 || typeof draft.includeBookings !== "boolean") throw new Error("Invalid recipients.");
  parseManualRecipients(draft.manualRecipients);
  if (!Array.isArray(draft.assetIds) || draft.assetIds.length > 10 || draft.assetIds.some(id => typeof id !== "string" || !uuidPattern.test(id))) throw new Error("Choose at most 10 attachments.");
  return { eventId: draft.eventId, subject: draft.subject.trim(), body: draft.body, includeBookings: draft.includeBookings, manualRecipients: draft.manualRecipients, assetIds: [...new Set(draft.assetIds as string[])] };
}

const markdown = new MarkdownIt({ html: false, breaks: true, linkify: true });
const escapeMarkdown = (value: string) => value.replace(/[\\`*_{}[\]()<>!#|]/g, "\\$&");

export function renderReminder(draft: Pick<ReminderDraft, "subject" | "body">, recipient: ReminderRecipient, assets: ReminderAsset[]) {
  const missing = new Set<string>();
  const replace = (template: string, escaped: boolean) => template.replace(/\{\{\s*([^{}]+?)\s*\}\}/g, (_, field: string) => {
    if (!REMINDER_FIELDS.includes(field as (typeof REMINDER_FIELDS)[number])) { missing.add(`Unknown field: ${field}`); return ""; }
    const value = recipient.values[field as keyof ReminderValues];
    if (!value?.trim()) missing.add(field);
    return escaped ? escapeMarkdown(value ?? "") : value ?? "";
  });
  const subject = replace(draft.subject, false);
  if (/[\r\n]/.test(subject) || subject.length > 998) missing.add("Invalid personalized subject");
  const body = replace(draft.body, true);
  const inlineIds = new Set<string>();
  // Only uploaded images are accepted as inline assets; no server-side URL fetching.
  const withImages = body.replace(/attachment:([a-z0-9-]+)/gi, (_, id: string) => {
    const asset = assets.find(asset => asset.id === id && ["image/png", "image/jpeg", "image/webp", "image/gif"].includes(asset.mime));
    if (!asset) { missing.add(`Missing inline image: ${id}`); return ""; }
    inlineIds.add(id);
    return `https://reminder-inline.invalid/${id}`;
  });
  let html = markdown.render(withImages);
  html = html.replace(/https:\/\/reminder-inline\.invalid\/([a-f0-9-]+)/gi, (_, id: string) => `cid:${id}@aftr`);
  // Preview and mail share the same safe parser (raw HTML is disabled).
  html = `<div style="font-family:Arial,sans-serif;max-width:640px;margin:auto;color:#171717;line-height:1.6;overflow-wrap:anywhere">${html}</div>`;
  html = html.replace(/<img /g, '<img style="max-width:100%;height:auto" ');
  return { subject, html, text: replace(draft.body, false), missing: [...missing], inlineIds: [...inlineIds] };
}
