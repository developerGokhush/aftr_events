"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight, CalendarDays, MapPin, ShoppingBag, Trash2 } from "lucide-react";
import type { CartDraft, CartEntry } from "@/shared/checkout-values";
import { ProgressButton } from "@/components/ui/progress-button";

export async function updateCheckoutCart(body: (CartDraft & { action: "save" }) | (Pick<CartDraft, "eventId" | "attempt"> & { action: "remove" })) {
  const response = await fetch("/api/checkout-cart", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  const result = await response.json();
  return { ok: response.ok, error: result.error as string | undefined, activePayment: result.activePayment === true, bookingId: result.bookingId as string | undefined };
}

export function SavedBookingCard({ item }: { item: CartEntry }) {
  const router = useRouter();
  const [removing, setRemoving] = useState(false);
  const [removed, setRemoved] = useState(false);
  const [error, setError] = useState("");
  const quantity = item.tickets.reduce((sum, ticket) => sum + ticket.quantity, 0);

  async function remove() {
    setRemoving(true);
    setError("");
    try {
      const result = await updateCheckoutCart({ action: "remove", eventId: item.eventId, attempt: item.attempt });
      if (!result.ok) throw new Error(result.error || "We couldn’t remove this booking.");
      setRemoved(true);
      router.refresh();
    } catch (error) {
      setError(error instanceof Error ? error.message : "We couldn’t remove this booking.");
    } finally { setRemoving(false); }
  }

  if (removed) return null;
  return <li className="af-pass-ticket">
    <div className="af-pass-ticket-body">
      <div className="af-pass-ticket-meta">
        <span className="af-pass-kind"><span className="af-icon-block af-lime"><ShoppingBag size={18} aria-hidden="true" /></span>{quantity} {quantity === 1 ? "ticket" : "tickets"}</span>
        <span className="af-status-pill">{item.status === "payment_review" ? "Payment under review" : item.status === "payment_started" ? "Payment started" : "Saved"}</span>
      </div>
      <h3>{item.name}</h3>
      <div className="af-pass-ticket-facts">
        {item.date && <span><CalendarDays size={15} aria-hidden="true" /> {item.date}</span>}
        {item.venue && <span><MapPin size={15} aria-hidden="true" /> {item.venue}</span>}
      </div>
      {error && <p className="af-feedback is-error" role="alert">{error}</p>}
      <div className="af-actions">
        {item.status === "payment_review" ? <Link className="af-button af-outline af-button-small" href="/contact">Contact AFTR <ArrowRight size={15} aria-hidden="true" /></Link> :
          <Link className="af-button af-black af-button-small" prefetch={false} href={`/events/${item.eventId}/checkout?resume=1`}>Continue booking <ArrowRight size={15} aria-hidden="true" /></Link>}
        {item.status === "saved" && <ProgressButton type="button" className="af-button af-outline af-button-small" pending={removing} busyLabel="Removing…" onClick={() => void remove()} aria-label={`Remove ${item.name}`}><Trash2 size={15} aria-hidden="true" /> Remove</ProgressButton>}
      </div>
    </div>
  </li>;
}
