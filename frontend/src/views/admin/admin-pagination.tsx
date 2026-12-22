import Link from "next/link";

export type AdminParams = { tab?: string; kind?: string; edit?: string; view?: string; event?: string; cafe?: string; page?: string; q?: string; status?: string; source?: string; notice?: string };

const pageSize = 40;

export const adminPageNumber = (raw?: string) => Math.max(1, Math.min(100000, Number.parseInt(raw ?? "1", 10) || 1));

export function AdminPagination({ href, page, count }: { href: (page: number) => string; page: number; count: number }) {
  return (page > 1 || count > pageSize) && <nav className="af-admin-pagination" aria-label="Result pages">
    <span>Page {page} of {Math.max(1, Math.ceil(count / pageSize))}</span>
    <div>
      {page > 1 && <Link className="af-button af-button-small af-outline" href={href(page - 1)} prefetch={false} scroll={false}>Previous</Link>}
      {page * pageSize < count && <Link className="af-button af-button-small af-outline" href={href(page + 1)} prefetch={false} scroll={false}>Next</Link>}
    </div>
  </nav>;
}
