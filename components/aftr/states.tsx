import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowUpRight, CircleAlert, Inbox } from "lucide-react";
import { RetryButton } from "./retry-button";

type StateProps = {
  title: string;
  text?: string;
  href?: string;
  label?: string;
  compact?: boolean;
  heading?: "h1" | "h2" | "h3";
};

function StatePanel({ title, text, href, label, compact, heading: Heading = "h3", failure = false, action }: StateProps & {
  failure?: boolean;
  action?: ReactNode;
}) {
  const Icon = failure ? CircleAlert : Inbox;
  return <div className="af-state" data-state={failure ? "error" : "empty"} data-compact={compact || undefined}>
    <span className="af-state-icon" aria-hidden="true"><Icon size={compact ? 19 : 24} /></span>
    <div className="af-state-content">
      <div className="af-state-copy" role={failure ? "alert" : undefined}>
        <Heading>{title}</Heading>
        {text && <p>{text}</p>}
      </div>
      {(action || (href && label)) && <div className="af-state-actions">
        {action}
        {href && label && <Link href={href} className={`af-button af-outline${compact ? " af-button-small" : ""}`}>{label}<ArrowUpRight size={15} aria-hidden="true" /></Link>}
      </div>}
    </div>
  </div>;
}

export function EmptyState(props: StateProps) {
  return <StatePanel {...props} />;
}

export function ErrorState(props: StateProps) {
  return <StatePanel {...props} failure />;
}

export function LoadError({ onRetry, reload, ...props }: StateProps & { onRetry?: () => void | Promise<void>; reload?: boolean }) {
  return <StatePanel {...props} failure action={<RetryButton onRetry={onRetry} small={props.compact} reload={reload} />} />;
}
