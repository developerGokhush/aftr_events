"use client";

import { startTransition, useActionState, useRef, useState } from "react";
import { submitMarketingBrief } from "@/app/aftr-actions";
import { Feedback } from "@/components/forms/forms";
import { ProgressButton } from "@/components/ui/progress-button";

export function MarketingBrief({ packages, selected }: { packages: { slug: string; title: string }[]; selected: string }) {
  const formRef = useRef<HTMLFormElement>(null);
  const [result, action, pending] = useActionState(async (previous: Awaited<ReturnType<typeof submitMarketingBrief>>, form: FormData) => {
    const response = await submitMarketingBrief(previous, form);
    if (response.message) formRef.current?.reset();
    return response;
  }, {});
  const [edited, setEdited] = useState<typeof result>();
  const confirmed = Boolean(result.message) && edited !== result;
  return <form ref={formRef} className="af-form af-marketing-brief-form" action={action} onChange={() => {
    if (confirmed) setEdited(result);
  }} onSubmit={event => {
    event.preventDefault();
    if (pending || confirmed) return;
    const values = new FormData(event.currentTarget);
    startTransition(() => action(values));
  }}>
    <div className="af-form-row">
      <label>Your name<input name="name" autoComplete="name" maxLength={120} required /></label>
      <label>Brand, café or event name<input name="brand" autoComplete="organization" maxLength={120} required /></label>
    </div>
    <div className="af-form-row">
      <label>Work email<input name="email" type="email" autoComplete="email" maxLength={254} required /></label>
      <label>Phone or WhatsApp <input name="phone" type="tel" autoComplete="tel" maxLength={32} /></label>
    </div>
    <div className="af-form-row">
      <label>Growth plan
        <select name="package" key={selected} aria-label="Growth plan" defaultValue={selected}>
          <option value="">Help me choose</option>
          {packages.map(plan => <option key={plan.slug} value={plan.slug}>{plan.title}</option>)}
        </select>
      </label>
      <label>Estimated budget<input name="budget" placeholder="e.g. ₹50,000 / month" maxLength={120} /></label>
    </div>
    <label>Project brief<textarea name="message" placeholder="Tell us about your goals, social handles or event dates." rows={4} maxLength={2100} required /></label>
    <div hidden><input name="website" tabIndex={-1} autoComplete="off" aria-label="Leave blank" /></div>
    <ProgressButton pending={pending} busyLabel="Submitting…" successLabel="Sent" succeeded={confirmed}>Submit project brief</ProgressButton>
    {!pending && edited !== result && <Feedback result={result} />}
  </form>;
}
