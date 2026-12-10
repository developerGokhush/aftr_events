"use client";

import { startTransition, useActionState, useState, type FormEvent } from "react";
import { Plus } from "lucide-react";
import { redeemOffer, saveContent, saveEvent, saveSite, signIn, updateEnquiry } from "@/app/admin/actions";
import { categories, contentLabels, defaultSite, lines, type ContentKind } from "@/lib/aftr-model";
import type { SiteItem } from "@/lib/aftr-public";
import { Feedback } from "./forms";

function preserveFields(action: (data: FormData) => void) {
  return (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    startTransition(() => action(values));
  };
}

type InputValue = string | number | null | undefined;
type EventFields = Record<string, unknown>;
type Tier = { id?: string; name?: string; description?: string; price?: number | string; ticket_limit?: number | string | null; ticket_value?: number | string | null; is_listed?: boolean; sold?: number };
const asInput = (value: unknown): InputValue => typeof value === "string" || typeof value === "number" ? value : undefined;

function Input({ name, label, value, type = "text", required, min, step }: {
  name: string; label: string; value?: InputValue; type?: string; required?: boolean; min?: number; step?: number;
}) {
  return <label>{label}<input name={name} defaultValue={value ?? ""} type={type} required={required} min={min} step={step} /></label>;
}

function TextArea({ name, label, value, rows = 3 }: { name: string; label: string; value?: InputValue; rows?: number }) {
  return <label>{label}<textarea name={name} rows={rows} defaultValue={value ?? ""} /></label>;
}

function Check({ name, label, checked }: { name: string; label: string; checked?: boolean }) {
  return <label className="af-check"><input type="checkbox" name={name} defaultChecked={checked} />{label}</label>;
}

export function LoginForm({ configured }: { configured: boolean }) {
  const [result, action, pending] = useActionState(signIn, {});
  return <form className="af-form" action={action}><label>Organizer password<input required name="password" type="password" autoComplete="current-password" /></label>
    <button className="af-button af-black" disabled={!configured || pending}>{pending ? "Signing in…" : "Sign in"}</button><Feedback result={result} />
  </form>;
}

export function EventForm({ event, tickets }: { event?: EventFields; tickets: Tier[] }) {
  const [result, action, pending] = useActionState(saveEvent, {});
  const [tiers, setTiers] = useState<Tier[]>(tickets.length ? tickets : [{}]);
  const val = (key: string) => asInput(event?.[key]);
  const rawContact = event?.contact_host || event?.contact_us;
  const contact = typeof rawContact === "string" ? parseContact(rawContact) : (rawContact ?? {}) as Record<string, unknown>;
  const status = val("publication_status") ?? (event?.is_active ? "published" : event ? "archived" : "draft");

  return <form className="af-form" action={action} onSubmit={preserveFields(action)}>
    <input type="hidden" name="id" value={val("id") ?? ""} /><input type="hidden" name="edited_at" value={val("edited_at") ?? ""} />
    <div className="af-panel af-stack">
      <h2>Event listing</h2>
      <Input label="Event title" name="name" value={val("name")} required />
      <TextArea label="Description" name="description" value={val("description")} rows={5} />
      <div className="af-form-row"><label>Category<select name="category" defaultValue={val("category") ?? ""}><option value="">Auto from title</option>{categories.map(item => <option key={item}>{item}</option>)}</select></label><Input label="Neighborhood" name="locality" value={val("locality")} /></div>
      <div className="af-form-row"><Input label="Calendar date" name="starts_on" type="date" value={val("starts_on")} /><Input label="Date label (optional)" name="date" value={val("date")} /></div>
      <div className="af-form-row"><Input label="Time" name="time" value={val("time")} /><Input label="Venue" name="venue" value={val("venue")} /></div>
      <Input label="Map URL" name="location" value={val("location")} />
      <TextArea label="Photo URLs, one per line (first is the cover)" name="image_urls" value={lines(event?.image_urls).join("\n")} />
      <TextArea label="Highlights, one per line" name="expectations" value={lines(event?.expectations).join("\n")} />
      <TextArea label="Event terms, one per line" name="terms_conditions" value={lines(event?.terms_conditions).join("\n")} />
    </div>
    <div className="af-panel af-stack">
      <h2>Host & publication</h2>
      <div className="af-form-row"><Input label="Organizer name" name="event_host" value={val("event_host")} /><Input label="Organizer profile URL" name="host_user" value={val("host_user") ?? val("hostUser")} /></div>
      <div className="af-form-row"><Input label="Host email" name="host_email" type="email" value={asInput(contact.email)} /><Input label="Host phone" name="host_phone" value={asInput(contact.phone ?? contact.mobile)} /></div>
      <div className="af-form-row"><label>Publication status<select name="status" defaultValue={status}><option value="draft">Draft</option><option value="published">Published</option><option value="archived">Archived</option></select></label><Check label="Feature on the home page" name="is_featured" checked={event?.is_featured === true} /></div>
    </div>
    <div className="af-panel af-stack">
      <div className="af-admin-heading"><div><h2>Tickets & inventory</h2><p>Set capacity in people. Leave capacity empty to sell without a tier limit. The event capacity applies across all tiers.</p></div><button type="button" className="af-button af-outline" disabled={tiers.length >= 100} onClick={() => setTiers([...tiers, {}])}><Plus size={16} /> Add tier</button></div>
      <input type="hidden" name="tier_count" value={tiers.length} />
      {tiers.map((tier, index) => <fieldset key={tier.id ?? index} className="af-tier af-stack">
        <legend>{tier.name || `Ticket tier ${index + 1}`}{typeof tier.sold === "number" && ` · ${tier.sold} admissions sold`}</legend>
        <input type="hidden" name={`tier_id_${index}`} value={tier.id ?? ""} />
        <div className="af-form-row"><Input name={`tier_name_${index}`} label="Ticket name" value={tier.name} /><Input name={`tier_price_${index}`} label="Price in ₹" type="number" min={0} step={0.01} value={tier.price} /></div>
        <TextArea name={`tier_description_${index}`} label="Ticket inclusions" value={tier.description} rows={2} />
        <div className="af-form-row"><Input name={`tier_limit_${index}`} label="Tier capacity" type="number" min={0} value={tier.ticket_limit} /><Input name={`tier_value_${index}`} label="Admits per pass" type="number" min={1} value={tier.ticket_value ?? 1} /></div>
        <Check label="Listed for sale" name={`tier_listed_${index}`} checked={tier.is_listed !== false} />
      </fieldset>)}
      <Input label="Event capacity across all tiers" name="selling_limit" type="number" min={0} value={val("selling_limit")} />
    </div>
    <div className="af-panel af-stack">
      <h2>Fee settings</h2>
      <div className="af-form-row"><Check name="has_gst" label="GST" checked={event?.has_gst === true} /><Input name="gst_percent" label="GST percent" type="number" step={0.01} min={0} value={val("gst_percent")} /></div>
      <div className="af-form-row"><Check name="has_platform_fee" label="Platform fee" checked={event?.has_platform_fee === true} /><Input name="platform_fee" label="Platform fee amount" type="number" step={0.01} min={0} value={val("platform_fee")} /></div>
      <div className="af-form-row"><Check name="has_payment_charge" label="Payment charge" checked={event?.has_payment_charge === true} /><Input name="payment_charges" label="Payment charge amount" type="number" step={0.01} min={0} value={val("payment_charges")} /></div>
    </div>
    <button disabled={pending} className="af-button af-black">{pending ? "Saving…" : "Save event"}</button><Feedback result={result} />
  </form>;
}

function parseContact(value: string): Record<string, unknown> {
  try { return JSON.parse(value) ?? {}; } catch { return {}; }
}

export function SiteForm({ settings }: { settings: typeof defaultSite }) {
  const [result, action, pending] = useActionState(saveSite, {});
  return <form className="af-form" action={action} onSubmit={preserveFields(action)}>
    <Input label="Home headline" name="heroFirst" value={settings.heroFirst} required /><Input label="Highlighted headline" name="heroAccent" value={settings.heroAccent} required />
    <TextArea label="Home introduction" name="heroDescription" value={settings.heroDescription} /><TextArea label="About page introduction" name="about" value={settings.about} rows={5} />
    <Input label="Public contact email" name="contactEmail" type="email" value={settings.contactEmail} required /><Input label="Instagram link" name="instagram" value={settings.instagram} required />
    <button className="af-button af-black" disabled={pending}>{pending ? "Saving…" : "Save site copy"}</button><Feedback result={result} />
  </form>;
}

export function ContentForm({ kind, item, cafes }: { kind: ContentKind; item?: SiteItem; cafes: SiteItem[] }) {
  const [result, action, pending] = useActionState(saveContent, {});
  return <form action={action} className="af-form" onSubmit={preserveFields(action)}>
    <input name="id" type="hidden" value={item?.id ?? ""} /><input name="kind" type="hidden" value={kind} />
    <Input label="Title" name="title" value={item?.title} required /><Input label="URL slug (defaults to title)" name="slug" value={item?.slug} />
    {kind === "offer" && <label>Partner café<select required name="cafe_id" defaultValue={item?.cafe_id ?? ""}><option value="">Select a café</option>{cafes.map(cafe => <option key={cafe.id} value={cafe.id}>{cafe.title}{cafe.published ? "" : " (draft)"}</option>)}</select></label>}
    <TextArea label="Summary" name="description" value={item?.description} />
    <TextArea label={kind === "offer" ? "Offer terms" : kind === "cafe" ? "Opening hours, menu and other details" : "Details"} name="details" value={item?.details} />
    {kind !== "offer" && <Input label="Image URL" name="image_url" value={item?.image_url} />}
    <div className="af-form-row"><Input label={kind === "cafe" ? "Café category" : "Label"} name="label" value={item?.label} />{kind === "cafe" && <Input label="Neighborhood" name="locality" value={item?.locality} />}</div>
    {kind === "cafe" && <Input label="Website or map URL" name="link_url" value={item?.link_url} />}
    <Input label="Sort order (lowest first)" name="sort_order" type="number" value={item?.sort_order ?? 0} />
    <Check name="published" label={`Publish in ${contentLabels[kind]}`} checked={item?.published} />
    <button className="af-button af-black" disabled={pending}>{pending ? "Saving…" : "Save content"}</button><Feedback result={result} />
  </form>;
}

export function EnquiryStatus({ id, status }: { id: string; status: string }) {
  const [result, action, pending] = useActionState(updateEnquiry, {});
  return <form action={action} className="af-form af-enquiry-status">
    <input type="hidden" name="id" value={id} /><label>Status<select name="status" defaultValue={status}><option value="new">New</option><option value="in_progress">In progress</option><option value="closed">Closed</option></select></label>
    <button className="af-button af-button-small af-outline" disabled={pending}>{pending ? "Saving…" : "Update"}</button><Feedback result={result} />
  </form>;
}

export function RedeemForm() {
  const [result, action, pending] = useActionState(redeemOffer, {});
  return <form action={action} className="af-form"><Input label="Offer pass code" name="code" required /><button className="af-button af-black" disabled={pending}>{pending ? "Redeeming…" : "Redeem pass"}</button><Feedback result={result} /></form>;
}
