import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { AdminError, AdminFrame, AdminHeading } from "@/components/aftr/admin";
import { EmptyState } from "@/components/aftr/states";
import { requireAdmin } from "@/lib/admin-auth";
import { aftrDb } from "@/lib/aftr-db";
import { uuidPattern } from "@/lib/aftr-model";
import type { CustomerRow } from "../page";

const pageSize = 30;
const formatter = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });
type OfferRow = { id: string; offer_title: string; cafe_title: string; redeemed_at: string | null; created_at: string };
type BookingRow = { id: string; event_name: string | null; event_date: string | null; checked_in: boolean; created_at: string };

export default async function CustomerDetail({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ page?: string; view?: string }>;
}) {
  await requireAdmin();
  const [{ id }, query] = await Promise.all([params, searchParams]);
  if (!uuidPattern.test(id)) notFound();
  const page = /^\d{1,5}$/.test(query.page ?? "") ? Math.max(1, Number(query.page)) : 1;
  const offers = query.view === "offers";
  const db = aftrDb();
  const [account, passes] = await Promise.all([
    db.rpc("aftr_admin_customers", { search_text: null, target_id: id }).maybeSingle<CustomerRow>(),
    offers ? db.from("aftr_offer_claims").select("id,offer_title,cafe_title,created_at,redeemed_at").eq("customer_id", id)
      .order("created_at", { ascending: false }).order("id").range((page - 1) * pageSize, page * pageSize)
      : db.rpc("aftr_account_bookings", { target_id: id }).order("created_at", { ascending: false }).order("id")
        .range((page - 1) * pageSize, page * pageSize),
  ]);
  if (!account.data && !account.error) notFound();
  const customer = account.data;
  const rows = (passes.data ?? []) as (BookingRow | OfferRow)[];
  const accountPath = `/admin/customers/${id}`;
  const passLink = (number: number) => `${accountPath}?view=${offers ? "offers" : "bookings"}&page=${number}`;

  return <AdminFrame current="customers">
    <Link href="/admin/customers" className="af-back"><ArrowLeft size={15} /> All customers</Link>
    <AdminHeading title={customer?.email ?? "Customer"} />
    {account.error ? <AdminError title="The customer account couldn’t load" /> : customer && <>
      <div className="af-panel af-stack">
        <div><span className="af-admin-tag">{customer.verified_at ? "Email verified" : "Pending verification"}</span></div>
        <div className="af-split">
          {customer.created_at && <p>Joined {formatter.format(new Date(customer.created_at))}</p>}
          <p>{customer.last_sign_in_at ? `Last sign-in ${formatter.format(new Date(customer.last_sign_in_at))}` : "No sign-in recorded yet"}</p>
        </div>
      </div>
      <nav className="af-segments" aria-label="Customer pass history">
        <Link href={accountPath} aria-current={offers ? undefined : "page"}>Bookings ({customer.booking_count})</Link>
        <Link href={`${accountPath}?view=offers`} aria-current={offers ? "page" : undefined}>Café passes ({customer.offer_count})</Link>
      </nav>
      {passes.error ? <AdminError title="Pass history couldn’t load" /> :
        <section className="af-panel">
          <h2>{offers ? "Café passes" : "Event bookings"}</h2>
          {rows.length ? <ul className="af-admin-list">
            {rows.slice(0, pageSize).map(pass => <li className="af-admin-row" key={pass.id}>
              {"offer_title" in pass ? <>
                <span><b>{pass.offer_title}</b><small>{pass.cafe_title} · {formatter.format(new Date(pass.created_at))}</small></span>
                <span className="af-admin-tag">{pass.redeemed_at ? "Redeemed" : "Available"}</span>
              </> : <>
                <span><b>{pass.event_name ?? "AFTR event"}</b><small>{pass.event_date || formatter.format(new Date(pass.created_at))}</small></span>
                <span className="af-admin-tag">{pass.checked_in ? "Checked in" : "Booked"}</span>
                <Link href={`/bookings/${pass.id}`} prefetch={false} aria-label={`Open ticket for ${pass.event_name ?? "AFTR event"}`}><ArrowUpRight size={17} /></Link>
              </>}
            </li>)}
          </ul> : <EmptyState compact title={offers ? "No café passes on this page" : "No bookings on this page"} />}
        </section>}
      {!passes.error && (page > 1 || rows.length > pageSize) && <nav className="af-actions" aria-label="Customer pass pages">
        {page > 1 && <Link href={passLink(page - 1)} className="af-button af-outline">Previous</Link>}
        <span>Page {page}</span>
        {rows.length > pageSize && <Link href={passLink(page + 1)} className="af-button af-outline">Next</Link>}
      </nav>}
    </>}
  </AdminFrame>;
}
