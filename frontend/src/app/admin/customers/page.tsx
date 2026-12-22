import Link from "next/link";
import Form from "next/form";
import { ContentSwap } from "@/components/motion/content-swap";
import { Suspense } from "react";
import { Search } from "lucide-react";
import { AdminError, AdminFrame, AdminHeading, AdminStatus } from "@/components/admin/admin-shell";
import { AdminPanelSkeleton } from "@/components/ui/route-skeletons";
import { EmptyState } from "@/components/layout/site";
import { requireAdmin } from "@/utils/auth/organizer-session";
import { backendRead } from "@/utils/api";

const pageSize = 30;

async function CustomerResults({ query, page }: { query: string; page: number }) {
  const result = await backendRead("organizer-customers", { q: query, page }).catch(() => null);
  const customers = result?.data ?? [];
  const unavailable = !result || Boolean(result.error);
  function pageLink(number: number) {
    return `/admin/customers?${new URLSearchParams({ page: String(number), ...(query && { q: query }) })}`;
  }

  return <>
    {unavailable ? <AdminError title="Customer records couldn’t load" text={result?.error?.code === "PGRST202" ? "Apply the AFTR first-party auth migration to enable customer records." : undefined} /> :
      customers.length ? <section className="af-panel af-admin-records">
        <div className="af-admin-heading"><h2>Customer directory</h2></div>
        <div className="af-admin-table-wrap"><table className="af-admin-table">
          <caption className="sr-only">Customer directory</caption>
          <thead><tr><th scope="col">Email address</th><th scope="col" className="af-admin-table-detail">Bookings</th><th scope="col" className="af-admin-table-detail">Café passes</th><th scope="col">Status</th></tr></thead>
          <tbody>{customers.slice(0, pageSize).map(customer => <tr key={customer.id}>
            <td><Link href={`/admin/customers/${customer.id}`} prefetch={false}>{customer.email}</Link>
              <small className="af-admin-compact-meta">{customer.booking_count} bookings · {customer.offer_count} café passes</small></td>
            <td className="af-admin-table-detail">{customer.booking_count}</td>
            <td className="af-admin-table-detail">{customer.offer_count}</td>
            <td><AdminStatus tone={customer.verified_at ? "positive" : "attention"}>{customer.verified_at ? "Verified" : "Pending verification"}</AdminStatus></td>
          </tr>)}</tbody>
        </table></div>
      </section> : <EmptyState title={query ? "No matching customers" : "No customers on this page"} text={query ? "Try a different email address." : "Customer records appear after their first verified sign-in."} href={query ? "/admin/customers" : undefined} label={query ? "Clear search" : undefined} />}
    {!unavailable && (page > 1 || customers.length > pageSize) && <nav className="af-admin-pagination" aria-label="Customer pages">
      <span>Page {page}</span><div>
      {page > 1 && <Link scroll={false} href={pageLink(page - 1)} className="af-button af-button-small af-outline">Previous</Link>}
      {customers.length > pageSize && <Link scroll={false} href={pageLink(page + 1)} className="af-button af-button-small af-outline">Next</Link>}
      </div>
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
    <Form scroll={false} className="af-form af-admin-toolbar af-panel" action="/admin/customers" aria-label="Search customer accounts">
      <label>Search by email<input type="search" name="q" defaultValue={query} maxLength={254} placeholder="name@example.com" /></label>
      <button type="submit" className="af-button af-black"><Search size={16} /> Search</button>
      {query && <Link href="/admin/customers" scroll={false} className="af-button af-outline">Clear search</Link>}
    </Form>
    <ContentSwap><Suspense fallback={<AdminPanelSkeleton page="customers" heading={false} />}>
      <CustomerResults query={query} page={page} />
    </Suspense></ContentSwap>
  </AdminFrame>;
}
