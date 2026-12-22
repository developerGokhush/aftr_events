import { ArrowUpRight } from "lucide-react";
import type { CSSProperties } from "react";

export function RelayArrow() {
  return <span className="af-relay-arrow" aria-hidden="true"><ArrowUpRight size={17} /><ArrowUpRight size={17} /></span>;
}

export function RollLabel({ children }: { children: string }) {
  return <span className="af-roll">
    <span className="af-roll-text">{children}</span>
    <span className="af-roll-visual" aria-hidden="true">{Array.from(children).map((letter, index) =>
      <span key={index} style={{ "--af-letter-delay": `${index * 12}ms` } as CSSProperties}>
        <span>{letter}</span><span>{letter}</span>
      </span>)}</span>
  </span>;
}

export function TraceOutline() {
  return <svg className="af-trace-outline" aria-hidden="true" width="100%" height="100%">
    <rect x="1.5" y="1.5" rx="20" pathLength="100" />
  </svg>;
}
