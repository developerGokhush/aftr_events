"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Bold, Check, ChevronLeft, ChevronRight, Clock, FileText, ImagePlus, Italic, Link2, LockKeyhole, Mail, Paperclip, RefreshCw, Send, Trash2, X } from "lucide-react";
import { EmptyState, ErrorState, LoadError } from "@/components/aftr/states";
import { LoadingArea, Skeleton, SkeletonLines, SkeletonRows } from "@/components/aftr/skeleton";
import { MAX_FILE_BYTES, MAX_TOTAL_BYTES, REMINDER_FIELDS, type ReminderAsset, type ReminderDraft } from "@/lib/reminders";

interface EventOption { id: string; name: string; date: string }
interface Campaign { id: string; event_id: string; subject_template: string; scheduled_at: string; status: string; total_count: number }
interface Delivery { id: string; email: string; booking_id: string | null; status: string; error: string | null; sent_at: string | null }
interface Preview { count: number; issues: { email: string; bookingId: string; fields: string[] }[]; sample: { email: string; bookingId: string; subject: string; html: string; index: number } }
const initialDraft: ReminderDraft = { eventId: "", includeBookings: true, manualRecipients: "", subject: "Reminder: {{event_name}}", body: "Hi {{name}},\n\nWe look forward to seeing you at **{{event_name}}**!\n\n**Date:** {{date}}\n**Time:** {{time}}\n**Venue:** {{venue}}\n\nSee you there,\nAFTR", assetIds: [] };
const fieldNames: Record<string, string> = { name: "Guest name", email: "Email", booking_id: "Booking ID", booking_url: "Booking link", tickets: "Ticket summary", event_name: "Event name", date: "Event date", time: "Event time", venue: "Venue", location: "Map link" };
const inputClass = "af-input";
const commandClass = "af-button af-button-small af-outline";
const primaryClass = "af-button af-black";
const localTime = (value: string) => new Date(value).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

export default function SendRemindersPage() {
  const [adminKey, setAdminKey] = useState("");
  const [connected, setConnected] = useState(false);
  const [events, setEvents] = useState<EventOption[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [workerLastRun, setWorkerLastRun] = useState<string | null>(null);
  const [draft, setDraft] = useState<ReminderDraft>(initialDraft);
  const [assets, setAssets] = useState<ReminderAsset[]>([]);
  const [tab, setTab] = useState<"compose" | "preview">("compose");
  const [target, setTarget] = useState<"subject" | "body">("body");
  const [field, setField] = useState("name");
  const [preview, setPreview] = useState<Preview | null>(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [readRetry, setReadRetry] = useState<(() => Promise<void>) | null>(null);
  const [notice, setNotice] = useState("");
  const [testEmail, setTestEmail] = useState("");
  const [deliveryMode, setDeliveryMode] = useState<"now" | "schedule">("now");
  const [scheduledAt, setScheduledAt] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [details, setDetails] = useState<{ campaign: Campaign; deliveries: Delivery[] } | null>(null);
  const [linkEditor, setLinkEditor] = useState(false);
  const [linkText, setLinkText] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const subjectRef = useRef<HTMLInputElement>(null);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const requestId = useRef<string | null>(null);
  const revision = useRef(0);

  const api = useCallback(async (path = "/api/reminders", body?: unknown, form?: FormData) => {
    const response = await fetch(path, { method: body || form ? "POST" : "GET", cache: "no-store", headers: { Authorization: `Bearer ${adminKey}`, ...(!form && body ? { "Content-Type": "application/json" } : {}) }, ...(form ? { body: form } : body ? { body: JSON.stringify(body) } : {}) });
    const result = await response.json().catch(() => ({ error: "Request failed. The file may exceed the server upload limit." }));
    if (!response.ok) throw new Error(result.error || "Request failed.");
    return result;
  }, [adminKey]);

  const refresh = useCallback(async () => {
    const result = await api();
    setEvents(result.events);
    setCampaigns(result.campaigns);
    setWorkerLastRun(result.workerLastRun);
    return result;
  }, [api]);

  useEffect(() => {
    if (!connected) return;
    const interval = setInterval(() => { refresh().catch(() => {}); }, 15000);
    return () => clearInterval(interval);
  }, [connected, refresh]);

  const changeDraft = (patch: Partial<ReminderDraft>) => {
    revision.current++;
    requestId.current = null;
    setDraft(previous => ({ ...previous, ...patch }));
    setPreview(null);
    if (readRetry) { setReadRetry(null); setError(""); }
    setConfirming(false);
    setNotice("");
  };

  const run = async (label: string, operation: () => Promise<void>, retryRead = false): Promise<void> => {
    setBusy(label); setError(""); setNotice(""); setReadRetry(null);
    try { await operation(); }
    catch (error) {
      setError(error instanceof Error ? error.message : "Something went wrong.");
      if (retryRead) setReadRetry(() => () => run(label, operation, true));
    }
    finally { setBusy(""); }
  };

  const insert = (text: string, destination = target, suffix = "") => {
    const control = destination === "subject" ? subjectRef.current : bodyRef.current;
    const start = control?.selectionStart ?? draft[destination].length;
    const end = control?.selectionEnd ?? start;
    const selection = draft[destination].slice(start, end);
    changeDraft({ [destination]: draft[destination].slice(0, start) + text + selection + suffix + draft[destination].slice(end) });
    requestAnimationFrame(() => { control?.focus(); control?.setSelectionRange(start + text.length, start + text.length + selection.length); });
  };

  const getPreview = async (index = 0) => {
    const version = revision.current;
    const result: Preview = await api("/api/reminders", { action: "preview", draft, index });
    if (version !== revision.current) throw new Error("The draft changed. Preview it again.");
    setPreview(result); setTab("preview");
    return result;
  };

  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    await run("Uploading", async () => {
      if (assets.length + files.length > 10) throw new Error("Choose at most 10 attachments.");
      if (assets.reduce((sum, file) => sum + file.size, 0) + [...files].reduce((sum, file) => sum + file.size, 0) > MAX_TOTAL_BYTES) throw new Error("Attachments must total 10 MB or less.");
      const uploaded: ReminderAsset[] = [];
      try {
        for (const file of files) {
          if (file.size > MAX_FILE_BYTES) throw new Error(`${file.name} exceeds 3 MB.`);
          const form = new FormData(); form.set("file", file);
          uploaded.push(await api("/api/reminders/assets", undefined, form));
        }
      } finally {
        if (uploaded.length) { setAssets(previous => [...previous, ...uploaded]); changeDraft({ assetIds: [...draft.assetIds, ...uploaded.map(asset => asset.id)] }); }
        if (fileRef.current) fileRef.current.value = "";
      }
    });
  };

  if (!connected) return <div className="af-stack">
    <div className="af-admin-heading"><div><h1>Event reminders</h1><p>Unlock the reminder workspace with your admin key.</p></div></div>
    <form className="af-panel af-form af-reminders-unlock" onSubmit={event => {
      event.preventDefault(); void run("Connecting", async () => { await refresh(); setConnected(true); }, true);
    }}>
      <label>Admin key<input id="admin-key" type="password" autoComplete="off" value={adminKey} onChange={event => { setAdminKey(event.target.value); setReadRetry(null); setError(""); }} disabled={!!busy} required /></label>
      {error && (readRetry ? <LoadError compact title="The reminder workspace couldn’t open" text={error} onRetry={readRetry} /> :
        <ErrorState compact title="The reminder workspace couldn’t open" text={error} />)}
      <button disabled={!!busy} className={primaryClass}><LockKeyhole size={16} />{busy || "Unlock"}</button>
    </form>
    {busy === "Connecting" && <div className="af-panel"><LoadingArea label="Loading the reminder workspace"><SkeletonRows count={3} /></LoadingArea></div>}
  </div>;

  return <div className="af-stack">
      <div className="af-admin-heading">
        <div><h1>Event reminders</h1><p>Compose, preview, and schedule reminders for guests.</p></div>
        <button className={commandClass} onClick={() => { setConnected(false); setAdminKey(""); setError(""); setReadRetry(null); setDetails(null); setPreview(null); setEvents([]); setCampaigns([]); }}><LockKeyhole size={15} />Lock</button>
      </div>
      <div>
        {error && <div className="mb-4">{readRetry ?
          <LoadError compact title="Reminder data couldn’t load" text={error} onRetry={readRetry} /> :
          <ErrorState compact title="The reminder action couldn’t complete" text={error} />}
        </div>}
        {notice && <p role="status" className="mb-4 border-l-4 border-emerald-500 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</p>}
        <div className="af-reminders-grid">
          <aside className="af-panel space-y-6 min-w-0">
            <section className="space-y-3">
              <h2 className="text-sm font-semibold text-neutral-500 uppercase">Recipients</h2>
              <label htmlFor="event" className="block text-sm font-medium">Event</label>
              <select id="event" value={draft.eventId} disabled={!!busy} className={inputClass} onChange={event => changeDraft({ eventId: event.target.value })}><option value="">Select event</option>{events.map(event => <option key={event.id} value={event.id}>{event.name} ({event.date})</option>)}</select>
              {!events.length && <EmptyState compact title="No events to send reminders for" href="/admin?tab=events" label="Manage events" />}
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={draft.includeBookings} disabled={!!busy} onChange={event => changeDraft({ includeBookings: event.target.checked })} className="accent-[#627e27] h-4 w-4" />Event bookings</label>
              <label htmlFor="manual" className="block text-sm font-medium">Additional recipients</label>
              <textarea id="manual" rows={5} value={draft.manualRecipients} disabled={!!busy} onChange={event => changeDraft({ manualRecipients: event.target.value })} placeholder={"Guest Name <guest@example.com>\nother@example.com"} className={inputClass} />
            </section>
            <section className="space-y-3 border-t border-neutral-200 pt-5">
              <h2 className="text-sm font-semibold text-neutral-500 uppercase">Delivery</h2>
              <div className="flex rounded-md border border-neutral-300 bg-white p-1" role="group" aria-label="Delivery time">{([['now', 'Now'], ['schedule', 'Schedule']] as const).map(([value, label]) => <button key={value} disabled={!!busy} aria-pressed={deliveryMode === value} className={`flex-1 rounded px-3 py-2 text-sm font-medium ${deliveryMode === value ? "bg-[var(--af-lime)] text-[var(--af-ink)]" : "text-neutral-500"}`} onClick={() => { setDeliveryMode(value); setConfirming(false); requestId.current = null; }}>{label}</button>)}</div>
              {deliveryMode === "schedule" && <><label htmlFor="schedule" className="block text-sm font-medium">Send at ({Intl.DateTimeFormat().resolvedOptions().timeZone})</label><input id="schedule" type="datetime-local" className={inputClass} value={scheduledAt} disabled={!!busy} onChange={event => { setScheduledAt(event.target.value); requestId.current = null; setConfirming(false); }} /></>}
            </section>
          </aside>

          <section className="af-panel space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-neutral-200">
              <div role="tablist" aria-label="Email editor" className="flex gap-5">
                <button role="tab" aria-selected={tab === "compose"} className={`pb-3 text-sm font-semibold border-b-2 ${tab === "compose" ? "border-[#63822a] text-[var(--af-ink)]" : "border-transparent text-neutral-500"}`} onClick={() => setTab("compose")}>Compose</button>
                <button role="tab" aria-selected={tab === "preview"} disabled={!!busy || !draft.eventId} className={`pb-3 text-sm font-semibold border-b-2 disabled:opacity-40 ${tab === "preview" ? "border-[#63822a] text-[var(--af-ink)]" : "border-transparent text-neutral-500"}`} onClick={() => { void run("Loading preview", async () => { await getPreview(); }, true); }}>Preview</button>
              </div>
              {preview && <span className="text-xs text-neutral-500 pb-3">{preview.count} emails</span>}
            </div>
            <div className="flex items-center flex-wrap gap-2">
              <select aria-label="Insert field into" value={target} onChange={event => setTarget(event.target.value as "subject" | "body")} className="af-input af-reminder-select"><option value="subject">Subject</option><option value="body">Body</option></select>
              <select aria-label="Personalization field" value={field} onChange={event => setField(event.target.value)} className="af-input af-reminder-select">{REMINDER_FIELDS.map(field => <option key={field} value={field}>{fieldNames[field]}</option>)}</select>
              <button disabled={!!busy || tab !== "compose"} className={commandClass} onClick={() => insert(`{{${field}}}`)}>Insert field</button>
            </div>

            {busy === "Loading preview" ? <LoadingArea label="Loading email preview">
              <div className="af-sk-stack"><SkeletonLines widths={["45%", "68%"]} /><Skeleton height={440} className="af-sk-input" /></div>
            </LoadingArea> : tab === "compose" ? <>
              <div><label htmlFor="subject" className="block text-sm font-medium mb-2">Subject</label><input id="subject" ref={subjectRef} value={draft.subject} disabled={!!busy} maxLength={300} onFocus={() => setTarget("subject")} onChange={event => changeDraft({ subject: event.target.value })} className={inputClass} /></div>
              <div>
                <label htmlFor="body" className="block text-sm font-medium mb-2">Body</label>
                <div className="border border-neutral-300 bg-white rounded-md overflow-hidden">
                  <div className="flex items-center gap-1 border-b border-neutral-200 bg-neutral-50 p-2">
                    <button title="Bold" aria-label="Bold" disabled={!!busy} className="p-2 hover:bg-neutral-200 rounded" onMouseDown={event => event.preventDefault()} onClick={() => insert("**", "body", "**")}><Bold size={16} /></button>
                    <button title="Italic" aria-label="Italic" disabled={!!busy} className="p-2 hover:bg-neutral-200 rounded" onMouseDown={event => event.preventDefault()} onClick={() => insert("_", "body", "_")}><Italic size={16} /></button>
                    <button title="Insert link" aria-label="Insert link" disabled={!!busy} className="p-2 hover:bg-neutral-200 rounded" onClick={() => setLinkEditor(!linkEditor)}><Link2 size={16} /></button>
                    <button title="Upload attachments or images" aria-label="Upload attachments or images" disabled={!!busy} className="p-2 hover:bg-neutral-200 rounded" onClick={() => fileRef.current?.click()}><Paperclip size={16} /></button>
                  </div>
                  <textarea id="body" ref={bodyRef} value={draft.body} disabled={!!busy} maxLength={30000} rows={16} onFocus={() => setTarget("body")} onChange={event => changeDraft({ body: event.target.value })} className="block w-full min-h-[320px] resize-y px-4 py-3 text-sm leading-7 outline-none font-mono disabled:bg-neutral-50" />
                </div>
                {linkEditor && <div className="flex flex-wrap gap-2 mt-3"><input aria-label="Link text" placeholder="Link text" className={`${inputClass} flex-1 min-w-[120px]`} value={linkText} onChange={event => setLinkText(event.target.value)} /><input aria-label="Link URL" placeholder="https://" className={`${inputClass} flex-1 min-w-[140px]`} value={linkUrl} onChange={event => setLinkUrl(event.target.value)} /><button className={commandClass} onClick={() => { if (!/^https?:\/\/[^\s<>]+$/i.test(linkUrl) || !linkText.trim()) { setError("Enter link text and a valid HTTP(S) URL."); return; } insert(`[${linkText.replace(/[\[\]\\]/g, "\\$&")}](${linkUrl.replace(/[()]/g, char => encodeURIComponent(char))})`, "body"); setLinkEditor(false); setLinkText(""); setLinkUrl(""); }}><Check size={16} />Add</button></div>}
              </div>
            </> : preview ? <div className="rounded-md border border-neutral-200 bg-white overflow-hidden">
              <div className="border-b border-neutral-200 p-4 space-y-2"><div className="flex justify-between items-center gap-3"><span className="text-xs font-medium text-neutral-500">{preview.sample.index + 1} / {preview.count}</span><div className="flex gap-1"><button title="Previous recipient" aria-label="Previous recipient" className="p-1.5 rounded hover:bg-neutral-100 disabled:opacity-30" disabled={!!busy || preview.sample.index === 0} onClick={() => { void run("Loading preview", async () => { await getPreview(preview.sample.index - 1); }, true); }}><ChevronLeft size={18} /></button><button title="Next recipient" aria-label="Next recipient" className="p-1.5 rounded hover:bg-neutral-100 disabled:opacity-30" disabled={!!busy || preview.sample.index + 1 >= preview.count} onClick={() => { void run("Loading preview", async () => { await getPreview(preview.sample.index + 1); }, true); }}><ChevronRight size={18} /></button></div></div><p className="text-sm break-all"><span className="text-neutral-500">To: </span>{preview.sample.email}</p>{preview.sample.bookingId && <p className="text-xs text-neutral-500 break-all">Booking: {preview.sample.bookingId}</p>}<h3 className="text-base font-semibold break-words">{preview.sample.subject}</h3></div>
              <iframe title="Personalized email preview" sandbox="" srcDoc={preview.sample.html} className="w-full h-[440px] border-0 bg-white" />
            </div> : null}

            {preview && preview.issues.length > 0 && <div role="alert" className="border-l-4 border-amber-500 bg-amber-50 p-4 text-sm"><h3 className="font-semibold mb-2">Missing fields in {preview.issues.length} emails</h3><ul className="space-y-1 max-h-40 overflow-auto">{preview.issues.map((issue, index) => <li key={index} className="break-words">{issue.email}{issue.bookingId ? ` (${issue.bookingId})` : ""}: {issue.fields.map(field => fieldNames[field] || field).join(", ")}</li>)}</ul></div>}

            <section className="border-t border-neutral-200 pt-4">
              <div className="flex items-center justify-between gap-3"><h2 className="text-sm font-semibold">Attachments <span className="font-normal text-neutral-500">({assets.length}/10)</span></h2><button disabled={!!busy} className={commandClass} onClick={() => fileRef.current?.click()}><Paperclip size={15} />Upload</button></div>
              <input ref={fileRef} type="file" multiple className="hidden" accept="image/png,image/jpeg,image/gif,image/webp,.pdf,.txt,.csv,.doc,.docx,.xls,.xlsx,.ppt,.pptx" onChange={event => { void upload(event.target.files); }} />
              <ul className="mt-3 divide-y divide-neutral-200">{assets.map(asset => <li key={asset.id} className="flex items-center gap-2 py-2 min-w-0"><FileText size={16} className="text-neutral-400 shrink-0" /><span className="text-sm truncate flex-1" title={asset.name}>{asset.name}</span><span className="text-xs text-neutral-400 shrink-0">{Math.ceil(asset.size / 1024)} KB</span>{asset.mime.startsWith("image/") && <button title="Insert image into body" aria-label={`Insert ${asset.name} into body`} disabled={!!busy} className="p-2 rounded hover:bg-neutral-200" onClick={() => { setTab("compose"); insert(`\n![${asset.name.replace(/[\[\]\\]/g, "\\$&")}](attachment:${asset.id})\n`, "body"); }}><ImagePlus size={16} /></button>}<button title="Remove attachment" aria-label={`Remove ${asset.name}`} disabled={!!busy} className="p-2 rounded hover:bg-neutral-200" onClick={() => { setAssets(previous => previous.filter(item => item.id !== asset.id)); changeDraft({ assetIds: draft.assetIds.filter(id => id !== asset.id) }); }}><Trash2 size={16} /></button></li>)}</ul>
            </section>
            <div className="flex flex-wrap items-end gap-3 border-t border-neutral-200 pt-4">
              <div className="flex-1 min-w-[160px]"><label htmlFor="test-email" className="block text-xs font-medium text-neutral-500 mb-2">Test recipient</label><input id="test-email" type="email" className={inputClass} value={testEmail} onChange={event => setTestEmail(event.target.value)} /></div>
              <button disabled={!!busy || !draft.eventId || !testEmail} className={commandClass} onClick={() => { void run("Sending test", async () => { await api("/api/reminders", { action: "test", draft, testEmail }); setNotice(`Test email accepted by SMTP for ${testEmail}.`); }); }}><Mail size={16} />Send test</button>
              <button disabled={!!busy || !draft.eventId} className={primaryClass} onClick={() => { void run("Reviewing", async () => { if (deliveryMode === "schedule" && (!scheduledAt || new Date(scheduledAt).getTime() < Date.now() + 60000)) throw new Error("Choose a scheduled time at least one minute in the future."); const result = await getPreview(); if (!result.issues.length) setConfirming(true); }); }}>{deliveryMode === "schedule" ? <Clock size={16} /> : <Send size={16} />}{busy || (deliveryMode === "schedule" ? "Review & Schedule" : "Review & Send")}</button>
            </div>
          </section>
        </div>

        <section className="af-panel mt-5">
          <p className={`text-xs mb-3 ${workerLastRun && Date.now() - new Date(workerLastRun).getTime() < 600000 ? "text-emerald-700" : "text-amber-700"}`}>Worker: {workerLastRun ? `last check-in ${localTime(workerLastRun)}` : "not connected"}</p>
          <div className="flex justify-between items-center mb-4"><h2 className="text-base font-semibold">Delivery History</h2><button title="Refresh history" aria-label="Refresh history" disabled={!!busy} className="p-2 rounded hover:bg-neutral-200" onClick={() => { void run("Refreshing", async () => { await refresh(); }, true); }}><RefreshCw size={17} /></button></div>
          {busy === "Refreshing" ? <LoadingArea label="Loading delivery history"><SkeletonRows count={3} /></LoadingArea> : !campaigns.length ? <EmptyState compact title="No reminders yet" text="Sent and scheduled reminders will appear here." /> : <div className="overflow-x-auto"><table className="w-full text-sm text-left"><thead className="border-b border-neutral-300 text-xs text-neutral-500"><tr><th className="py-3 pr-4">Subject</th><th className="py-3 pr-4">Send time</th><th className="py-3 pr-4">Emails</th><th className="py-3 pr-4">Status</th><th className="py-3">Actions</th></tr></thead><tbody className="divide-y divide-neutral-200">{campaigns.map(campaign => <tr key={campaign.id}><td className="py-3 pr-4 max-w-[260px] break-words">{campaign.subject_template}</td><td className="py-3 pr-4 whitespace-nowrap">{localTime(campaign.scheduled_at)}</td><td className="py-3 pr-4">{campaign.total_count}</td><td className="py-3 pr-4"><span className={campaign.status === "completed" ? "text-emerald-700" : campaign.status === "completed_with_errors" ? "text-red-700" : "text-neutral-600"}>{campaign.status.replaceAll("_", " ")}</span></td><td className="py-3"><div className="flex gap-2"><button className="text-[var(--af-ink)] underline" disabled={!!busy} onClick={() => { void run("Loading history", async () => { const result = await api(`/api/reminders?campaignId=${campaign.id}`); setDetails({ campaign, deliveries: result.deliveries }); }, true); }}>Details</button>{campaign.status === "queued" && <button className="text-red-700 hover:underline" disabled={!!busy} onClick={() => { if (window.confirm("Cancel pending emails? Emails already handed to SMTP cannot be recalled.")) void run("Cancelling", async () => { await api("/api/reminders", { action: "cancel", campaignId: campaign.id }); await refresh(); }); }}>Cancel</button>}</div></td></tr>)}</tbody></table></div>}
        </section>
      </div>

      {confirming && preview && <div className="fixed inset-0 z-50 bg-black/40 p-4 flex items-center justify-center"><section role="dialog" aria-modal="true" aria-label="Confirm reminder" className="af-panel w-full max-w-md shadow-lg"><h2 className="text-lg font-semibold mb-4">{deliveryMode === "schedule" ? "Schedule reminder?" : "Send reminder?"}</h2><p className="text-sm text-neutral-600 mb-2">{preview.count} personalized emails, one per booking or unmatched manual address.</p><p className="text-sm font-medium mb-5">{deliveryMode === "schedule" ? localTime(new Date(scheduledAt).toISOString()) : "Send now"}</p><div className="flex justify-end gap-3"><button className={commandClass} disabled={!!busy} onClick={() => setConfirming(false)}>Back</button><button className={primaryClass} disabled={!!busy} onClick={() => { void run("Queueing", async () => { requestId.current ??= crypto.randomUUID(); const result = await api("/api/reminders", { action: "queue", draft, requestId: requestId.current, scheduledAt: deliveryMode === "schedule" ? new Date(scheduledAt).toISOString() : null }); setConfirming(false); await refresh(); setNotice(`${result.count} emails queued${deliveryMode === "schedule" ? ` for ${localTime(result.scheduledAt)}` : " for immediate delivery"}.`); if (deliveryMode === "now") { for (let i = 0; i < 10; i++) { const result = await api("/api/reminders", { action: "process" }); await refresh(); if (!result.processed) break; } } }); }}><Send size={16} />{busy || "Confirm"}</button></div></section></div>}
      {busy === "Loading history" && <section className="af-panel"><LoadingArea label="Loading delivery details"><SkeletonRows count={3} /></LoadingArea></section>}
      {details && <div className="fixed inset-0 z-50 bg-black/40 p-4 flex items-center justify-center"><section role="dialog" aria-modal="true" aria-label="Delivery details" className="af-panel w-full max-w-3xl max-h-[85vh] flex flex-col shadow-lg"><div className="p-5 border-b border-neutral-200 flex justify-between gap-3"><h2 className="font-semibold">Delivery Details</h2><button title="Close details" aria-label="Close details" onClick={() => setDetails(null)}><X size={20} /></button></div><div className="p-5 overflow-auto"><table className="w-full text-left text-sm"><thead><tr className="text-xs text-neutral-500 border-b"><th className="pb-3 pr-3">Recipient</th><th className="pb-3 pr-3">Status</th><th className="pb-3">Result</th></tr></thead><tbody className="divide-y divide-neutral-200">{!details.deliveries.length && <tr><td colSpan={3}><EmptyState compact title="No deliveries for this reminder" /></td></tr>}{details.deliveries.map(delivery => <tr key={delivery.id}><td className="py-3 pr-3 break-all">{delivery.email}{delivery.booking_id && <p className="text-xs text-neutral-400 mt-1">{delivery.booking_id}</p>}</td><td className="py-3 pr-3">{delivery.status}</td><td className="py-3 text-xs text-neutral-500 break-words">{delivery.error || (delivery.sent_at ? localTime(delivery.sent_at) : "-")}</td></tr>)}</tbody></table></div></section></div>}
    </div>;
}
