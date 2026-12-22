"use client";

import { useActionState } from "react";
import { ArrowUpRight, Utensils } from "lucide-react";
import { decideDining } from "@/app/admin/dining/actions";
import { manageDiningPayment, requestDining } from "@/app/dine-in/actions";
import { money } from "@/shared/aftr-model";
import { Feedback } from "@/components/forms/forms";
import { ProgressButton } from "@/components/ui/progress-button";

export function DiningRequestForm({ cafe }: { cafe: string }) {
  const [result, action, pending] = useActionState(requestDining, {});
  return <form action={action} className="af-form">
    <input type="hidden" name="cafe" value={cafe} />
    <div className="af-form-row"><label>Date<input type="date" name="date" required /></label><label>Time (IST)<input type="time" name="time" required /></label></div>
    <label>Guests<input type="number" name="guests" min="1" max="20" defaultValue="2" required /></label>
    <Feedback result={result} />
    <ProgressButton pending={pending} busyLabel="Sending…"><Utensils size={16} aria-hidden="true" /> Request a table</ProgressButton>
  </form>;
}

export function DiningPaymentForm({ id, amount, expired }: { id: string; amount: number; expired: boolean }) {
  const [result, action, pending] = useActionState(manageDiningPayment, {});
  return <form action={action} className="af-stack">
    <input type="hidden" name="reservation" value={id} />
    <div className="af-dining-buttons">
      {!expired && <button className="af-button af-black af-button-small" name="intent" value="pay" disabled={pending}>Pay {money(amount / 100)} <ArrowUpRight size={15} /></button>}
      <button className="af-button af-outline af-button-small" name="intent" value="check" disabled={pending}>{pending ? "Checking…" : "Check payment"}</button>
    </div>
    <Feedback result={result} />
  </form>;
}

export function DiningDecisionForm({ id }: { id: string }) {
  const [result, action, pending] = useActionState(decideDining, {});
  return <form action={action} className="af-form">
    <input type="hidden" name="reservation" value={id} />
    <label>Payment required (₹)<input type="number" name="amount" min="0" max="100000" step="0.01" placeholder="Leave blank if none" /></label>
    <div className="af-dining-buttons">
      <button className="af-button af-black af-button-small" name="intent" value="approve" disabled={pending}>Approve</button>
      <button className="af-button af-outline af-button-small" name="intent" value="decline" disabled={pending} formNoValidate>Decline</button>
    </div>
    <Feedback result={result} />
  </form>;
}
