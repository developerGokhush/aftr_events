"use client";

import { useActionState } from "react";
import { ArrowRight, Ticket } from "lucide-react";
import { claimOffer, saveOfferPass, submitEnquiry, type FormResult } from "@/app/aftr-actions";
import { enquiryKinds } from "@/lib/aftr-model";

export function Feedback({ result }: { result: FormResult }) {
  if (result.error) return <p role="alert" className="af-feedback is-error">{result.error}</p>;
  if (result.message) return <p role="status" className="af-feedback">{result.message}</p>;
  return null;
}

export function EnquiryForm({ kind }: { kind?: typeof enquiryKinds[number] }) {
  const [result, action, pending] = useActionState(submitEnquiry, {});
  const newsletter = kind === "Newsletter";
  return <form className="af-form" action={action}>
    {kind ? <input type="hidden" name="kind" value={kind} /> : <label>What can we help with?<select name="kind">{enquiryKinds.filter(item => item !== "Newsletter").map(item => <option key={item}>{item}</option>)}</select></label>}
    {!newsletter && <label>Your name<input name="name" autoComplete="name" required maxLength={120} /></label>}
    <label>Email address<input name="email" type="email" autoComplete="email" required maxLength={254} /></label>
    {!newsletter && <label>{kind === "Host an event" ? "Tell us about your event" : "Your message"}<textarea name="message" rows={5} required maxLength={3000} /></label>}
    <div hidden><input name="website" tabIndex={-1} autoComplete="off" aria-label="Leave blank" /></div>
    <button className="af-button af-black" disabled={pending}>{pending ? "Sending…" : newsletter ? "Subscribe" : "Send enquiry"} <ArrowRight size={16} /></button>
    <Feedback result={result} />
  </form>;
}

export function OfferForm({ id }: { id: string }) {
  const [result, action, pending] = useActionState(claimOffer, {});
  return <form className="af-form" action={action}>
    <input type="hidden" name="offer" value={id} />
    <button className="af-button af-black" disabled={pending}><Ticket size={16} /> {pending ? "Claiming…" : "Claim offer pass"}</button>
    <Feedback result={result} />
  </form>;
}

export function SaveOfferPassForm({ id }: { id: string }) {
  const [result, action, pending] = useActionState(saveOfferPass, {});
  return <form className="af-form" action={action}>
    <input type="hidden" name="pass" value={id} />
    <button className="af-button af-outline" disabled={pending}>{pending ? "Saving…" : "Save to My Passes"}</button>
    <Feedback result={result} />
  </form>;
}
