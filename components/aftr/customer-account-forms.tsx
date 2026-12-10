"use client";

import { useActionState, useState } from "react";
import { LogOut } from "lucide-react";
import { saveAccountLocation, saveProfile, signOutEverywhere } from "@/app/account/actions";
import { neighborhoods } from "@/lib/aftr-location";
import { Feedback } from "./forms";

export function CustomerProfileForm({ name, phone }: { name: string; phone: string }) {
  const [result, action, pending] = useActionState(saveProfile, {});
  const [displayName, setDisplayName] = useState(name);
  const [contactPhone, setContactPhone] = useState(phone);
  return <form className="af-form" action={action}>
    <div className="af-form-row">
      <label>Display name<input name="name" autoComplete="name" maxLength={80} value={displayName} onChange={event => setDisplayName(event.target.value)} /></label>
      <label><span>Contact phone <small>Optional</small></span><input name="phone" type="tel" autoComplete="tel" maxLength={32} value={contactPhone} onChange={event => setContactPhone(event.target.value)} /></label>
    </div>
    <div className="af-account-form-actions"><button className="af-button af-black" disabled={pending}>{pending ? "Saving…" : "Save profile"}</button><Feedback result={result} /></div>
  </form>;
}

export function CustomerLocationForm({ area }: { area: string }) {
  const [result, action, pending] = useActionState(saveAccountLocation, {});
  const [selected, setSelected] = useState(area);
  return <form className="af-form af-account-location-form" action={action}>
    <label>Preferred neighborhood<select name="area" value={selected} onChange={event => setSelected(event.target.value)}>
      <option value="">All Hyderabad</option>
      {neighborhoods.map(item => <option key={item}>{item}</option>)}
    </select></label>
    <div className="af-account-form-actions"><button className="af-button af-outline" disabled={pending}>{pending ? "Saving…" : "Save location"}</button><Feedback result={result} /></div>
  </form>;
}

export function CustomerGlobalSignOut() {
  const [result, action, pending] = useActionState(signOutEverywhere, {});
  return <details className="af-account-global-signout">
    <summary>Sign out all devices</summary>
    <p>End all AFTR sessions for this account, including this one.</p>
    <form action={action} className="af-account-form-actions"><button className="af-button af-outline af-button-small" disabled={pending}><LogOut size={15} /> {pending ? "Signing out…" : "Confirm sign-out"}</button><Feedback result={result} /></form>
  </details>;
}
