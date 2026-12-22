import Link from "next/link";
import Form from "next/form";
import { ChevronDown, Mail, Search } from "lucide-react";
import { EnquiryStatusForm } from "@/components/admin/admin-forms";
import { AdminError, AdminHeading, AdminStatus } from "@/components/admin/admin-shell";
import { TabRail } from "@/components/motion/tab-rail";
import { EmptyState } from "@/components/ui/states";
import { enquiryStatuses, type EnquirySource, type EnquiryStatus } from "@/shared/aftr-model";
import type { OrganizerEnquiry } from "@/shared/contracts/aftr-api";
import { backendRead } from "@/utils/api";
import { AdminPagination, adminPageNumber, type AdminParams } from "./admin-pagination";

const sources = {
  contact: { label: "Contact form", href: "/contact" },
  host: { label: "Host an Event", href: "/host" },
  cafe: { label: "Café partnerships", href: "/contact?topic=cafe" },
  marketing: { label: "Marketing brief", href: "/marketing#brief" },
  about: { label: "About newsletter", href: "/about" },
} satisfies Record<EnquirySource, { label: string; href: string }>;
const statuses = Object.keys(enquiryStatuses) as EnquiryStatus[];
const tones = { new: "attention", in_progress: "info", closed: "positive" } as const;
const formatter = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });

function inboxLink(values: Record<string, string | number | undefined> = {}) {
  const query = new URLSearchParams({ tab: "enquiries" });
  for (const [key, value] of Object.entries(values)) if (value) query.set(key, String(value));
  return `/admin?${query}`;
}

function SourceLabel({ source }: { source: OrganizerEnquiry["source"] }) {
  const form = source && sources[source];
  return form ? <Link href={form.href} prefetch={false} className="af-text-link">{form.label}</Link> : <span>Page not recorded</span>;
}

function EnquiryRow({ entry }: { entry: OrganizerEnquiry }) {
  const form = entry.source && sources[entry.source];
  const replyAddress = encodeURIComponent(entry.email).replace("%40", "@");
  return <details className="af-admin-record-row">
    <summary>
      <span className="af-break"><b>{entry.name}</b><span className="af-admin-record-meta">{entry.kind}</span></span>
      <span className="af-admin-summary-meta">{form ? form.label : "Page not recorded"}<time className="af-admin-record-meta" dateTime={entry.created_at}>{formatter.format(new Date(entry.created_at))}</time></span>
      <AdminStatus tone={tones[entry.status]}>{enquiryStatuses[entry.status]}</AdminStatus>
      <ChevronDown size={16} aria-hidden="true" />
    </summary>
    <div className="af-disclosure-body">
      <div className="af-admin-record-detail">
        <dl className="af-admin-enquiry-facts">
          <div><dt>Sender email</dt><dd>{entry.email}</dd></div>
          <div><dt>Submission page</dt><dd><SourceLabel source={entry.source} /></dd></div>
        </dl>
        <p className="af-content-text">{entry.message}</p>
        <a className="af-button af-button-small af-outline" href={`mailto:${replyAddress}`}><Mail size={14} aria-hidden="true" /> Reply by email</a>
        <EnquiryStatusForm id={entry.id} status={entry.status} />
      </div>
    </div>
  </details>;
}

export async function EnquiriesPanel({ params }: { params: AdminParams }) {
  const page = adminPageNumber(params.page);
  const newsletters = params.kind === "newsletter";
  const kind = newsletters ? "newsletter" : undefined;
  const status = !newsletters ? statuses.find(item => item === params.status) : undefined;
  const source = [...Object.keys(sources), "unrecorded"].find(item => item === params.source);
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 120) : "";
  const result = await backendRead("organizer-enquiries", { page, kind, q, status, source }).catch(() => null);
  const { data, error, count, totals } = result ?? {};
  const unavailable = !result || Boolean(error);
  const filtered = Boolean(status || source || q);

  return <>
    <AdminHeading title="Enquiries" description="Triage messages from AFTR’s public forms and reply to the sender." />
    <div className="af-admin-inbox-summary">
      <TabRail className="af-filters" group="admin-inbox" label="Inbox views">
        <Link scroll={false} href={inboxLink()} aria-current={!newsletters ? "page" : undefined}>Enquiries</Link>
        <Link scroll={false} href={inboxLink({ kind: "newsletter" })} aria-current={newsletters ? "page" : undefined}>Newsletter subscribers</Link>
      </TabRail>
    </div>
    <details className="af-panel af-admin-sources">
      <summary>Where do these submissions come from?</summary>
      <div className="af-disclosure-body">
        <p>The public forms below send submissions to this inbox. The category describes the message. The submission page is recorded for newer entries.</p>
        <nav aria-label="Public enquiry forms">{Object.values(sources).map(form => <Link key={form.href} href={form.href} prefetch={false}>{form.label}</Link>)}</nav>
      </div>
    </details>
    <Form scroll={false} className="af-panel af-form af-admin-toolbar" action="/admin" aria-label="Filter inbox">
      <input type="hidden" name="tab" value="enquiries" />
      {kind && <input type="hidden" name="kind" value={kind} />}
      {status && <input type="hidden" name="status" value={status} />}
      <label className="af-admin-search-field">Search inbox<input name="q" type="search" defaultValue={q} maxLength={120} placeholder={newsletters ? "Email address" : "Name, email or message"} /></label>
      {!newsletters && <label>Submission page<select name="source" aria-label="Submission page" defaultValue={source ?? ""}>
        <option value="">All pages</option>
        {Object.entries(sources).map(([key, form]) => <option value={key} key={key}>{form.label}</option>)}
        <option value="unrecorded">Page not recorded</option>
      </select></label>}
      <button type="submit" className="af-button af-black"><Search size={15} aria-hidden="true" /> Apply filters</button>
      {filtered && <Link className="af-button af-outline" scroll={false} href={inboxLink({ kind })}>Clear filters</Link>}
    </Form>
    {!newsletters && <TabRail label="Enquiry status" className="af-filters" group="admin-enquiry-status">
      <Link scroll={false} href={inboxLink({ q, source })} aria-current={!status ? "page" : undefined}>All {totals && <span>{totals.new + totals.in_progress + totals.closed}</span>}</Link>
      {statuses.map(item => <Link key={item} scroll={false} href={inboxLink({ q, source, status: item })} aria-current={item === status ? "page" : undefined}>{enquiryStatuses[item]} {totals && <span>{totals[item]}</span>}</Link>)}
    </TabRail>}
    {unavailable ? <AdminError title="The inbox couldn’t load" text={error?.code === "42P01" ? "Apply the AFTR platform migration to enable the inbox." : undefined} /> :
      data?.length ? <section className="af-panel af-admin-records">
        <div className="af-admin-heading"><h2>{newsletters ? "Subscribers" : "Messages"}</h2><span className="af-admin-record-meta">{count ?? 0} {newsletters ? "subscribers" : "messages"}</span></div>
        {newsletters ? <div className="af-admin-table-wrap"><table className="af-admin-table">
          <caption className="sr-only">Newsletter subscribers</caption>
          <thead><tr><th scope="col">Email address</th><th scope="col">Submission page</th><th scope="col">Newsletter preference</th></tr></thead>
          <tbody>{data.map(entry => <tr key={entry.id}><td>{entry.email}</td><td><SourceLabel source={entry.source} /></td><td>{entry.newsletter_withdrawn_at ? "Unsubscribed" : entry.newsletter_consent_at ? "Opted in" : "Consent unrecorded"}</td></tr>)}</tbody>
        </table></div> : data.map(entry => <EnquiryRow key={entry.id} entry={entry} />)}
      </section> : <EmptyState title={filtered ? "No matching submissions" : newsletters ? "No subscribers yet" : "No enquiries yet"}
        text={filtered ? "Try a different search or different filters." : "New submissions will appear here."} />}
    {!unavailable && <AdminPagination href={number => inboxLink({ kind, q, status, source, page: number })} count={count ?? 0} page={page} />}
  </>;
}
