import Link from "next/link";
import { Suspense } from "react";
import { ArrowUpRight, Search } from "lucide-react";
import { AdminError, AdminFrame, AdminHeading } from "@/components/aftr/admin";
import { AdminPanelSkeleton } from "@/components/aftr/route-skeletons";
import { EmptyState } from "@/components/aftr/site";
import { requireAdmin } from "@/lib/admin-auth";
import { aftrDb } from "@/lib/aftr-db";

export type CustomerRow = {
  id: string;
  email: string;
  created_at: string;
  verified_at: string | null;
  last_sign_in_at: string | null;
  booking_count: number;
  offer_count: number;
};

const pageSize = 30;

async function CustomerResults({ query, page }: { query: string; page: number }) {
  const { data, error } = await aftrDb().rpc("aftr_admin_customers", { search_text: query || null, target_id: null })
    .order("created_at", { ascending: false }).order("id").range((page - 1) * pageSize, page * pageSize);
  const customers = (data ?? []) as CustomerRow[];
  function pageLink(number: number) {
    return `/admin/customers?${new URLSearchParams({ page: String(number), ...(query && { q: query }) })}`;
  }

  return <>
    {error ? <AdminError title="Customer records couldn’t load" text={error.code === "PGRST202" ? "Apply the AFTR first-party auth migration to enable customer records." : undefined} /> :
      customers.length ? <div className="af-panel af-admin-list">
        {customers.slice(0, pageSize).map(customer => <Link href={`/admin/customers/${customer.id}`} className="af-admin-row" key={customer.id} prefetch={false}>
          <span><b>{customer.email}</b><small>{customer.booking_count} {customer.booking_count === 1 ? "booking" : "bookings"} · {customer.offer_count} café {customer.offer_count === 1 ? "pass" : "passes"}</small></span>
          <span className="af-admin-tag">{customer.verified_at ? "Verified" : "Pending verification"}</span><ArrowUpRight size={17} aria-hidden="true" />
        </Link>)}
      </div> : <EmptyState title={query ? "No matching customers" : "No customers on this page"} text={query ? "Try a different email address." : "Customer records appear after their first verified sign-in."} href={query ? "/admin/customers" : undefined} label={query ? "Clear search" : undefined} />}
    {!error && (page > 1 || customers.length > pageSize) && <nav className="af-actions" aria-label="Customer pages">
      {page > 1 && <Link href={pageLink(page - 1)} className="af-button af-outline">Previous</Link>}
      <span>Page {page}</span>
      {customers.length > pageSize && <Link href={pageLink(page + 1)} className="af-button af-outline">Next</Link>}
    </nav>}
  </>;
}

export default async function CustomersPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  await requireAdmin();
  const params = await searchParams;
  const query = typeof params.q === "string" ? params.q.trim().slice(0, 254) : "";
  const page = /^\d{1,5}$/.test(params.page ?? "") ? Math.max(1, Number(params.page)) : 1;
  return <AdminFrame current="customers">
    <AdminHeading title="Customers" description="Look up customer accounts and review their pass history." />
    <form className="af-form af-admin-inline-form af-panel" action="/admin/customers">
      <label>Search by email<input type="search" name="q" defaultValue={query} maxLength={254} placeholder="name@example.com" /></label>
      <button type="submit" className="af-button af-black"><Search size={16} /> Search</button>
      {query && <Link href="/admin/customers" className="af-button af-outline">Clear search</Link>}
    </form>
    <Suspense key={JSON.stringify([query, page])} fallback={<AdminPanelSkeleton page="customers" heading={false} />}>
      <CustomerResults query={query} page={page} />
    </Suspense>
  </AdminFrame>;
}
