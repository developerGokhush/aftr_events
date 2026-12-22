import type { CSSProperties } from "react";

export function ScrollWords({ text, start = 0 }: { text: string; start?: number }) {
  return text.split(/(\s+)/u).map((part, index) => index % 2 ? part :
    <span className="af-scroll-word" key={index} style={{ "--af-word-index": start + index / 2 } as CSSProperties}>{part}</span>);
}

export function ScrollRule() {
  return <svg className="af-scroll-rule" width="100%" height="2" viewBox="0 0 100 2" preserveAspectRatio="none" aria-hidden="true" focusable="false">
    <path d="M0 1H100" pathLength="1" vectorEffect="non-scaling-stroke" />
  </svg>;
}
