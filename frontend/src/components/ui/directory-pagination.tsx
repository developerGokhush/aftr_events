import Link from "next/link";

export function DirectoryPagination({ page, pageSize, total, href }: {
  page: number; pageSize: number; total: number; href: (page: number) => string;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages === 1 && page === 1) return null;
  return <nav className="af-actions mt-6" aria-label="Result pages">
    {page > 1 && <Link className="af-button af-outline" href={href(page - 1)} scroll={false}>Previous</Link>}
    <span>Page {page} of {pages}</span>
    {page < pages && <Link className="af-button af-outline" href={href(page + 1)} scroll={false}>Next</Link>}
  </nav>;
}
