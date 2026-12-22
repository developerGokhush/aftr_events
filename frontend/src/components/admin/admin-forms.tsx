"use client";

import Link from "next/link";
import { startTransition, useActionState, useState, type FormEvent } from "react";
import { Plus } from "lucide-react";
import { redeemOffer, saveContent, saveEvent, saveSite, signIn, updateEnquiry } from "@/app/admin/actions";
import { categories, defaultSite, enquiryStatuses, lines, publicUrl, type ContentKind, type EnquiryStatus } from "@/shared/aftr-model";
import { campaignDetails } from "@/shared/marketing-content";
import type { SiteItem } from "@/utils/public-content";
import { Feedback } from "@/components/forms/forms";
import { ElasticSwitch } from "@/components/ui/elastic-switch";
import { ProgressButton } from "@/components/ui/progress-button";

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
  return <ElasticSwitch name={name} defaultChecked={checked}>{label}</ElasticSwitch>;
}

export function LoginForm({ configured }: { configured: boolean }) {
  const [result, action, pending] = useActionState(signIn, {});
  return <form className="af-form" action={action}><label>Organizer password<input required name="password" type="password" autoComplete="current-password" /></label>
    <ProgressButton className="af-button af-black" pending={pending} busyLabel="Signing in…" disabled={!configured}>Sign in</ProgressButton><Feedback result={result} />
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
    <div className="af-panel af-stack" id="event-edit-listing">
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
    <div className="af-panel af-stack" id="event-edit-publication">
      <h2>Host & publication</h2>
      <div className="af-form-row"><Input label="Organizer name" name="event_host" value={val("event_host")} /><Input label="Organizer profile URL" name="host_user" value={val("host_user") ?? val("hostUser")} /></div>
      <div className="af-form-row"><Input label="Host email" name="host_email" type="email" value={asInput(contact.email)} /><Input label="Host phone" name="host_phone" value={asInput(contact.phone ?? contact.mobile)} /></div>
      <div className="af-form-row"><label>Publication status<select name="status" defaultValue={status}><option value="draft">Draft</option><option value="published">Published</option><option value="archived">Archived</option></select></label><Check label="Feature on the home page" name="is_featured" checked={event?.is_featured === true} /></div>
    </div>
    <div className="af-panel af-stack" id="event-edit-tickets">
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
    <div className="af-panel af-stack" id="event-edit-fees">
      <h2>Fee settings</h2>
      <div className="af-form-row"><Check name="has_gst" label="GST" checked={event?.has_gst === true} /><Input name="gst_percent" label="GST percent" type="number" step={0.01} min={0} value={val("gst_percent")} /></div>
      <div className="af-form-row"><Check name="has_platform_fee" label="Platform fee" checked={event?.has_platform_fee === true} /><Input name="platform_fee" label="Platform fee amount" type="number" step={0.01} min={0} value={val("platform_fee")} /></div>
      <div className="af-form-row"><Check name="has_payment_charge" label="Payment charge" checked={event?.has_payment_charge === true} /><Input name="payment_charges" label="Payment charge amount" type="number" step={0.01} min={0} value={val("payment_charges")} /></div>
    </div>
    <ProgressButton className="af-button af-black" pending={pending} busyLabel="Saving…">Save event</ProgressButton><Feedback result={result} />
  </form>;
}

function parseContact(value: string): Record<string, unknown> {
  try { return JSON.parse(value) ?? {}; } catch { return {}; }
}

export function SiteForm({ settings }: { settings: typeof defaultSite }) {
  const [result, action, pending] = useActionState(saveSite, {});
  return <form className="af-form af-admin-site-form" action={action} onSubmit={preserveFields(action)}>
    <fieldset><legend>Home page</legend>
      <div className="af-form-row"><Input label="Home headline" name="heroFirst" value={settings.heroFirst} required /><Input label="Highlighted headline" name="heroAccent" value={settings.heroAccent} required /></div>
      <TextArea label="Home introduction" name="heroDescription" value={settings.heroDescription} />
    </fieldset>
    <fieldset><legend>About page</legend><TextArea label="About page introduction" name="about" value={settings.about} rows={5} /></fieldset>
    <fieldset><legend>Contact and social</legend>
      <div className="af-form-row"><Input label="Public contact email" name="contactEmail" type="email" value={settings.contactEmail} required /><Input label="Instagram link" name="instagram" value={settings.instagram} required /></div>
    </fieldset>
    <ProgressButton className="af-button af-black" pending={pending} busyLabel="Saving…">Save site settings</ProgressButton><Feedback result={result} />
  </form>;
}

export function ContentForm({ kind, item, cafes, backHref, cafeId }: { kind: ContentKind; item?: SiteItem; cafes: SiteItem[]; backHref: string; cafeId?: string }) {
  const [result, action, pending] = useActionState(saveContent, {});
  const campaign = kind === "case" ? campaignDetails(item?.details ?? "") : undefined;
  return <form action={action} className="af-form af-admin-content-editor" onSubmit={preserveFields(action)}>
    <input name="id" type="hidden" value={item?.id ?? ""} /><input name="kind" type="hidden" value={kind} />
    {item?.id && <input name="previous_published" type="hidden" value={String(item.published)} />}
    {cafeId && <input name="cafe_filter" type="hidden" value={cafeId} />}
    {item && kind !== "cafe" && <>
      <input name="locality" type="hidden" value={item.locality} />
      <input name="link_url" type="hidden" value={publicUrl(item.link_url)} />
      {kind === "offer" && <input name="image_url" type="hidden" value={publicUrl(item.image_url)} />}
    </>}
    <div className="af-stack">
      <section className="af-panel af-admin-editor-section" aria-labelledby="content-details">
        <h2 id="content-details">Details</h2>
        <Input label="Title" name="title" value={item?.title} required />
        {kind === "offer" && <label>
          <span id="content-partner-label">Partner café</span>
          <select aria-labelledby="content-partner-label" required name="cafe_id" defaultValue={item?.cafe_id ?? cafeId ?? ""}>
            <option value="">Select a café</option>
            {cafes.map(cafe => <option key={cafe.id} value={cafe.id}>{cafe.title}{cafe.published ? "" : " (draft)"}</option>)}
          </select>
        </label>}
        {kind === "cafe" ? <div className="af-form-row">
          <Input label="Café category" name="label" value={item?.label} />
          <Input label="Neighborhood" name="locality" value={item?.locality} />
        </div> : <Input label={kind === "package" ? "Price display (e.g. ₹50,000 / month)" : kind === "case" ? "Campaign category" : "Label"} name="label" value={item?.label} />}
        {campaign && <Input label="Campaign result (optional)" name="campaignResult" value={campaign.result} />}
        <TextArea label="Summary" name="description" value={item?.description} rows={2} />
        <TextArea label={kind === "offer" ? "Offer terms" : kind === "cafe" ? "Opening hours, menu and other details" : kind === "case" ? "Campaign details" : "Deliverables (one per line)"} name="details" value={campaign?.notes ?? item?.details} rows={4} />
      </section>
      {kind !== "offer" && <section className="af-panel af-admin-editor-section" aria-labelledby="content-media">
        <h2 id="content-media">{kind === "cafe" ? "Media & links" : "Media"}</h2>
        <Input label="Image URL" name="image_url" value={item?.image_url} />
        {kind === "cafe" && <Input label="Website or map URL" name="link_url" value={item?.link_url} />}
      </section>}
    </div>
    <section className="af-panel af-admin-editor-section" aria-labelledby="content-publishing">
      <h2 id="content-publishing">Publishing</h2>
      <div className="af-admin-publish-setting">
        <Check name="published" label="Publish on the website" checked={item?.published} />
        <p>Turn this off to keep the entry as a draft.</p>
      </div>
      <Input label="URL slug (defaults to title)" name="slug" value={item?.slug} />
      <Input key={item?.sort_order} label="Sort order (lowest first)" name="sort_order" type="number" value={item?.sort_order ?? 0} />
      <div className="af-admin-editor-actions">
        <ProgressButton className="af-button af-black" pending={pending} busyLabel="Saving…">{item?.id ? "Save changes" : "Create entry"}</ProgressButton>
        {!pending && <Link className="af-button af-outline" href={backHref}>Cancel</Link>}
      </div>
      <Feedback result={result} />
    </section>
  </form>;
}

export function EnquiryStatusForm({ id, status }: { id: string; status: EnquiryStatus }) {
  const [result, action, pending] = useActionState(updateEnquiry, {});
  const [draft, setDraft] = useState<{ from: EnquiryStatus; value: EnquiryStatus }>();
  const value = draft?.from === status ? draft.value : status;
  return <form action={action} className="af-form af-enquiry-status">
    <input type="hidden" name="id" value={id} /><input type="hidden" name="previous" value={status} />
    <label>Status<select name="status" aria-label="Status" value={value} disabled={pending} onChange={event => setDraft({ from: status, value: event.target.value as EnquiryStatus })}>
      {Object.entries(enquiryStatuses).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
    </select></label>
    <ProgressButton className="af-button af-outline" disabled={value === status} pending={pending} busyLabel="Saving…">Update status</ProgressButton>
    <Feedback result={result} />
  </form>;
}

export function RedeemForm() {
  const [result, action, pending] = useActionState(redeemOffer, {});
  return <form action={action} className="af-form"><Input label="Offer pass code" name="code" required /><ProgressButton className="af-button af-black" pending={pending} busyLabel="Redeeming…">Redeem pass</ProgressButton><Feedback result={result} /></form>;
}
