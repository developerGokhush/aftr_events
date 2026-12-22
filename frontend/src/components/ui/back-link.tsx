import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export function BackLink({ href, children, className }: { href: string; children: ReactNode; className?: string }) {
  return <Link href={href} className={className ? `af-back-link ${className}` : "af-back-link"}>
    <span className="af-back-link-icon"><ArrowLeft size={16} aria-hidden="true" /></span>
    <span>{children}</span>
  </Link>;
}
