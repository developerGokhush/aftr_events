"use client";

import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { QrCode, Ticket } from "lucide-react";
import { claimOffer, saveOfferPass, submitCafeEnquiry, submitEnquiry, type FormResult } from "@/app/aftr-actions";
import { enquiryKinds, type EnquirySource } from "@/shared/aftr-model";
import { ProgressButton } from "@/components/ui/progress-button";

export function Feedback({ result }: { result: FormResult }) {
  if (result.error) return <p key={result.error} role="alert" className="af-feedback is-error">{result.error}</p>;
  if (result.message) return <p key={result.message} role="status" className="af-feedback">{result.message}</p>;
  return null;
}

export function EnquiryForm({ kind, source }: { kind?: typeof enquiryKinds[number]; source: EnquirySource }) {
  const cafe = source === "cafe";
  const contact = source === "contact" || cafe;
  const formRef = useRef<HTMLFormElement>(null);
  const [result, action, pending] = useActionState(cafe ? submitCafeEnquiry : submitEnquiry.bind(null, source), {});
  useEffect(() => {
    if (result.message) formRef.current?.reset();
  }, [result]);
  const [edited, setEdited] = useState<FormResult>();
  const confirmed = Boolean(result.message) && edited !== result;
  const newsletter = kind === "Newsletter";
  return <form ref={formRef} className={contact ? "af-form af-contact-form" : "af-form"} action={action}
    onChange={() => { if (confirmed) setEdited(result); }} onSubmit={event => {
      event.preventDefault();
      if (pending || confirmed) return;
      const values = new FormData(event.currentTarget);
      startTransition(() => action(values));
    }}>
    {kind ? <input type="hidden" name="kind" value={kind} /> : <label>What can we help with?<select name="kind">{enquiryKinds.filter(item => item !== "Newsletter").map(item => <option key={item}>{item}</option>)}</select></label>}
    {cafe && <div className="af-contact-fields">
      <label>Café name<input name="cafeName" autoComplete="organization" required maxLength={120} /></label>
      <label>Neighborhood<input name="neighborhood" placeholder="e.g. Sainikpuri" required maxLength={120} /></label>
    </div>}
    <div className={contact ? "af-contact-fields" : "contents"}>
      {!newsletter && <label>Your name<input name="name" autoComplete="name" required maxLength={120} /></label>}
      <label>Email address<input name="email" type="email" autoComplete="email" required maxLength={254} /></label>
    </div>
    {!newsletter && <label>{cafe ? "How would you like to partner with AFTR?" : kind === "Host an event" ? "Tell us about your event" : "Your message"}
      <textarea name="message" rows={5} placeholder={cafe ? "For example, we’d love to host a weekend coffee tasting." : undefined} required maxLength={cafe ? 2400 : 3000} />
    </label>}
    {newsletter ? <label className="af-check"><input type="checkbox" name="newsletterConsent" value="yes" required />
      Email me AFTR updates. I can unsubscribe in my account.
    </label> : <p className="af-pass-ticket-facts">AFTR uses these details to respond to your enquiry.</p>}
    <div hidden><input name="website" tabIndex={-1} autoComplete="off" aria-label="Leave blank" /></div>
    <ProgressButton pending={pending} busyLabel="Sending…" successLabel={newsletter ? "Request received" : "Sent"} succeeded={confirmed}>
      {newsletter ? "Subscribe" : cafe ? "Send partnership enquiry" : "Send enquiry"}
    </ProgressButton>
    {!pending && edited !== result && <Feedback result={result} />}
  </form>;
}

export function OfferForm({ id, compact, title }: { id: string; compact?: boolean; title?: string }) {
  const [result, action, pending] = useActionState(claimOffer, {});
  return <form className="af-form" action={action}>
    <input type="hidden" name="offer" value={id} />
    <ProgressButton className={compact ? "af-button af-black af-button-small" : undefined}
      aria-label={title ? `Claim QR pass for ${title}` : undefined} pending={pending} busyLabel="Claiming…">
      {compact ? <><QrCode size={16} aria-hidden="true" /> Claim QR pass</> : <><Ticket size={16} aria-hidden="true" /> Claim offer pass</>}
    </ProgressButton>
    <Feedback result={result} />
  </form>;
}

export function SaveOfferPassForm({ id }: { id: string }) {
  const [result, action, pending] = useActionState(saveOfferPass, {});
  return <form className="af-form" action={action}>
    <input type="hidden" name="pass" value={id} />
    <ProgressButton className="af-button af-outline" pending={pending} busyLabel="Saving…">Save to My Passes</ProgressButton>
    <Feedback result={result} />
  </form>;
}
