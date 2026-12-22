import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowUpRight } from "lucide-react";
import { BackLink } from "@/components/ui/back-link";
import { AdminError, AdminFrame, AdminHeading, AdminStatus } from "@/components/admin/admin-shell";
import { TabRail } from "@/components/motion/tab-rail";
import { ContentSwap } from "@/components/motion/content-swap";
import { EmptyState } from "@/components/ui/states";
import { requireAdmin } from "@/utils/auth/organizer-session";
import { backendRead } from "@/utils/api";
import { uuidPattern } from "@/shared/aftr-model";

const pageSize = 30;
const formatter = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });

export default async function CustomerDetail({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ page?: string; view?: string }>;
}) {
  await requireAdmin();
  const [{ id }, query] = await Promise.all([params, searchParams]);
  if (!uuidPattern.test(id)) notFound();
  const page = /^\d{1,5}$/.test(query.page ?? "") ? Math.max(1, Number(query.page)) : 1;
  const offers = query.view === "offers";
  const result = await backendRead("organizer-customer", { id, page, view: query.view }).catch(() => null);
  if (!result) return <AdminFrame current="customers">
    <BackLink href="/admin/customers">Back to customers</BackLink>
    <AdminHeading title="Customer" />
    <AdminError title="The customer account couldn’t load" />
  </AdminFrame>;
  const [account, passes] = result;
  if (!account.data && !account.error) return <AdminFrame current="customers">
    <EmptyState heading="h1" title="Customer not found" text="Search the customer directory for the correct email address." href="/admin/customers" label="Back to customers" back />
  </AdminFrame>;
  const customer = account.data;
  const rows = passes.data ?? [];
  const accountPath = `/admin/customers/${id}`;
  const passLink = (number: number) => `${accountPath}?view=${offers ? "offers" : "bookings"}&page=${number}`;

  return <AdminFrame current="customers">
    <BackLink href="/admin/customers">Back to customers</BackLink>
    <AdminHeading title={customer?.email ?? "Customer"} />
    {account.error ? <AdminError title="The customer account couldn’t load" /> : customer && <>
      <div className="af-panel af-stack">
        <div className="af-admin-heading"><h2>Account details</h2><AdminStatus tone={customer.verified_at ? "positive" : "attention"}>{customer.verified_at ? "Email verified" : "Pending verification"}</AdminStatus></div>
        <dl className="af-admin-enquiry-facts">
          {customer.created_at && <div><dt>Joined</dt><dd>{formatter.format(new Date(customer.created_at))}</dd></div>}
          <div><dt>Last sign-in</dt><dd>{customer.last_sign_in_at ? formatter.format(new Date(customer.last_sign_in_at)) : "No sign-in recorded"}</dd></div>
        </dl>
      </div>
      <TabRail className="af-filters" group="admin-customer-history" label="Customer pass history">
        <Link href={accountPath} scroll={false} aria-current={offers ? undefined : "page"}>Bookings ({customer.booking_count})</Link>
        <Link href={`${accountPath}?view=offers`} scroll={false} aria-current={offers ? "page" : undefined}>Café passes ({customer.offer_count})</Link>
      </TabRail>
      <ContentSwap>
        <div className="af-admin-swap-panel af-stream-content" key={`${offers}:${page}`}>
          {passes.error ? <AdminError title="Pass history couldn’t load" /> :
            <section className="af-panel">
              <h2>{offers ? "Café passes" : "Event bookings"}</h2>
              {rows.length ? <ul className="af-admin-list">
                {rows.slice(0, pageSize).map(pass => <li className="af-admin-row" key={pass.id}>
                  {"offer_title" in pass ? <>
                    <span><b>{pass.offer_title}</b><small>{pass.cafe_title} · {formatter.format(new Date(pass.created_at))}</small></span>
                    <AdminStatus tone={pass.redeemed_at ? "positive" : "info"}>{pass.redeemed_at ? "Redeemed" : "Available"}</AdminStatus>
                  </> : <>
                    <span><b>{pass.event_name ?? "AFTR event"}</b><small>{pass.event_date || formatter.format(new Date(pass.created_at))}</small></span>
                    <AdminStatus tone={pass.checked_in ? "positive" : "info"}>{pass.checked_in ? "Checked in" : "Booked"}</AdminStatus>
                    <Link href={`/bookings/${pass.id}`} prefetch={false} aria-label={`Open ticket for ${pass.event_name ?? "AFTR event"}`}><ArrowUpRight size={17} /></Link>
                  </>}
                </li>)}
              </ul> : <EmptyState compact title={offers ? "No café passes on this page" : "No bookings on this page"} />}
            </section>}
          {!passes.error && (page > 1 || rows.length > pageSize) && <nav className="af-actions" aria-label="Customer pass pages">
            {page > 1 && <Link href={passLink(page - 1)} scroll={false} className="af-button af-outline">Previous</Link>}
            <span>Page {page}</span>
            {rows.length > pageSize && <Link href={passLink(page + 1)} scroll={false} className="af-button af-outline">Next</Link>}
          </nav>}
        </div>
      </ContentSwap>
    </>}
  </AdminFrame>;
}
