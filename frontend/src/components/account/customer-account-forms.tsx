"use client";

import { useActionState, useState } from "react";
import { saveAccountLocation, saveProfile, signOutEverywhere, unsubscribeNewsletter } from "@/app/account/actions";
import { Feedback } from "@/components/forms/forms";
import { HoldConfirm } from "@/components/ui/hold-confirm";
import { ProgressButton } from "@/components/ui/progress-button";

export function CustomerProfileForm({ name, phone }: { name: string; phone: string }) {
  const [result, action, pending] = useActionState(saveProfile, {});
  const [displayName, setDisplayName] = useState(name);
  const [contactPhone, setContactPhone] = useState(phone);
  return <form className="af-form" action={action}>
    <div className="af-form-row">
      <label>Display name<input name="name" autoComplete="name" maxLength={200} value={displayName} onChange={event => setDisplayName(event.target.value)} /></label>
      <label><span>Contact phone <small>Optional</small></span><input name="phone" type="tel" autoComplete="tel" maxLength={32} value={contactPhone} onChange={event => setContactPhone(event.target.value)} /></label>
    </div>
    <div className="af-account-form-actions"><ProgressButton pending={pending} busyLabel="Saving…">Save profile</ProgressButton><Feedback result={result} /></div>
  </form>;
}

export function CustomerLocationForm({ area, options }: { area: string; options: string[] }) {
  const [result, action, pending] = useActionState(saveAccountLocation, {});
  return <form className="af-form af-account-location-form" action={action}>
    <label>Preferred neighborhood<select key={area} name="area" defaultValue={area}>
      <option value="">All Hyderabad</option>
      {area && !options.includes(area) && <option disabled value={area}>{area} (unavailable)</option>}
      {options.map(item => <option key={item}>{item}</option>)}
    </select></label>
    <div className="af-account-form-actions"><ProgressButton className="af-button af-outline" pending={pending} busyLabel="Saving…">Save location</ProgressButton><Feedback result={result} /></div>
  </form>;
}

export function CustomerGlobalSignOut() {
  const [result, action, pending] = useActionState(signOutEverywhere, {});
  return <details className="af-account-global-signout">
    <summary>Sign out all devices</summary>
    <div className="af-disclosure-body">
      <p>End all AFTR sessions for this account, including this one.</p>
      <form action={action} className="af-account-form-actions"><HoldConfirm pending={pending} /><Feedback result={result} /></form>
    </div>
  </details>;
}

export function NewsletterOptOut() {
  const [result, action, pending] = useActionState(unsubscribeNewsletter, {});
  return <form className="af-account-form-actions" action={action}>
    <ProgressButton className="af-button af-outline" pending={pending} busyLabel="Updating…">Unsubscribe from AFTR updates</ProgressButton>
    <Feedback result={result} />
  </form>;
}
