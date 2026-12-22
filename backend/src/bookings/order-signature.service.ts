import { createHmac, timingSafeEqual } from "node:crypto";
import type { PoolClient } from "pg";
import { uuidPattern } from "@/shared/aftr-model";
import { loadTicketAvailability } from "../events/ticket-inventory.service";
import { validateTicketSelection } from "@/shared/ticket-availability";

import type { OrderTicket } from "@/shared/checkout-values";
export type OrderSnapshot = { orderId: string; eventId: string; couponCode: string | null; tickets: OrderTicket[];
  attendee?: { name: string; email: string; phone: string }; amount?: number; expiresAt?: number;
  eventTerms?: { version: string; text: string[] } };

function checkoutSecret() {
  return process.env.RAZORPAY_KEY_SECRET || process.env.AFTR_CUSTOMER_AUTH_SECRET;
}

function sign(value: string) {
  return createHmac("sha256", checkoutSecret()!).update(value).digest("hex");
}

export function sameSignature(expected: string, actual: unknown) {
  return typeof actual === "string" && /^[a-f0-9]{64}$/i.test(actual) &&
    timingSafeEqual(Buffer.from(expected, "hex"), Buffer.from(actual, "hex"));
}

export function signOrder(snapshot: OrderSnapshot) {
  const encoded = Buffer.from(JSON.stringify(snapshot)).toString("base64url");
  return `${encoded}.${sign(`aftr-order:${encoded}`)}`;
}

export function verifyOrder(value: unknown, data: Record<string, unknown>) {
  if (typeof value !== "string" || value.length > 48000 || !checkoutSecret()) return null;
  const [encoded, signature, ...rest] = value.split(".");
  if (!encoded || rest.length || !sameSignature(sign(`aftr-order:${encoded}`), signature)) return null;
  const snapshot = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as OrderSnapshot;
  if (snapshot.amount === 0) return snapshot.orderId.startsWith("free_") && snapshot.attendee &&
    typeof snapshot.expiresAt === "number" && snapshot.expiresAt > Date.now() ? snapshot : null;
  if (!process.env.RAZORPAY_KEY_SECRET) return null;
  if (snapshot.orderId !== data.razorpay_order_id || typeof data.razorpay_payment_id !== "string" ||
    !sameSignature(sign(`${snapshot.orderId}|${data.razorpay_payment_id}`), data.razorpay_signature)) return null;
  return snapshot;
}

export function requestedTickets(value: unknown) {
  if (!Array.isArray(value) || !value.length || value.length > 100) return null;
  const valid = value.every(item => item && typeof item.id === "string" && uuidPattern.test(item.id) &&
    Number.isInteger(item.quantity) && item.quantity > 0 && item.quantity <= 1000);
  if (!valid || new Set(value.map(item => item.id)).size !== value.length) return null;
  return value as { id: string; quantity: number }[];
}

export async function priceTickets(eventId: string, selection: NonNullable<ReturnType<typeof requestedTickets>>, transaction?: PoolClient) {
  const inventory = await loadTicketAvailability([eventId], { transaction });
  const error = validateTicketSelection(selection, inventory);
  if (error) return { error, tickets: null };
  const tickets = selection.map(item => {
    const ticket = inventory.find(tier => tier.id === item.id)!;
    return { id: ticket.id, name: ticket.name, quantity: item.quantity, price: Number(ticket.price), ticket_value: Number(ticket.ticket_value ?? 1) };
  });
  return { error: null, tickets };
}

