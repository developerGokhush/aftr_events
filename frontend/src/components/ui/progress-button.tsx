import { LoaderCircle } from "lucide-react";
import type { ComponentPropsWithRef } from "react";

export function ProgressButton({ children, pending, busyLabel, successLabel, succeeded = false, className = "af-button af-black", disabled, type = "submit", ...button }: ComponentPropsWithRef<"button"> & {
  pending: boolean;
  busyLabel: string;
  successLabel?: string;
  succeeded?: boolean;
}) {
  const success = Boolean(successLabel && succeeded && !pending);
  return <button {...button} type={type} className={`${className} af-progress-button`} data-pending={pending} data-succeeded={success || undefined}
    aria-busy={pending || undefined} disabled={disabled || pending || success}>
    <span className="af-progress-ready" aria-hidden={pending || success || undefined}>{children}</span>
    <span className="af-progress-busy" aria-hidden={!pending || undefined}><LoaderCircle size={16} aria-hidden="true" />{busyLabel}</span>
    {successLabel && <span className="af-progress-success" aria-hidden={!success || undefined}>
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <path d="m3 8 3.5 3.5L13 5" pathLength="1" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>{successLabel}
    </span>}
  </button>;
}
