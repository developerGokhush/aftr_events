import type { CSSProperties, ReactNode } from "react";

export function Skeleton({ width, height, className = "" }: {
  width?: CSSProperties["width"]; height?: CSSProperties["height"]; className?: string;
}) {
  return <span aria-hidden="true" className={`af-sk ${className}`} style={{ width, height }} />;
}

export function LoadingArea({ label, children }: { label: string; children: ReactNode }) {
  return <div data-loading={label}>
    <span role="status" className="sr-only">{label}</span>
    <div aria-hidden="true" aria-busy="true">{children}</div>
  </div>;
}

export function SkeletonLines({ widths = ["88%", "72%", "54%"] }: { widths?: string[] }) {
  return <div className="af-sk-lines">{widths.map((width, index) => <Skeleton key={index} width={width} height={12} />)}</div>;
}

export function SkeletonFields({ count = 3 }: { count?: number }) {
  return <div className="af-form">
    {Array.from({ length: count }, (_, index) => <div className="af-sk-field" key={index}>
      <Skeleton width="32%" height={11} />
      <Skeleton height={43} className="af-sk-input" />
    </div>)}
  </div>;
}

export function SkeletonRows({ count = 4 }: { count?: number }) {
  return <div className="af-admin-list">
    {Array.from({ length: count }, (_, index) => <div className="af-admin-row af-sk-row" key={index}>
      <div><Skeleton width={index % 2 ? "65%" : "82%"} height={15} /><Skeleton width="46%" height={10} /></div>
      <Skeleton width={56} height={20} className="af-sk-pill" />
    </div>)}
  </div>;
}

export function SkeletonCards({ kind = "media", cafe = false }: { kind?: "media" | "panel"; cafe?: boolean }) {
  return <div className={cafe ? "af-grid af-cafe-grid" : "af-grid"}>
    {Array.from({ length: cafe ? 2 : 3 }, (_, index) => kind === "media"
      ? <div key={index} className="af-card">
        <Skeleton className="af-card-image af-sk-image" />
        <div className="af-card-body af-sk-stack"><Skeleton width="38%" height={11} /><Skeleton width="78%" height={22} /><Skeleton width="60%" height={13} /></div>
        <div className="af-card-foot"><Skeleton width="34%" height={13} /><Skeleton width={32} height={32} className="af-sk-pill" /></div>
      </div>
      : <div key={index} className="af-panel af-sk-stack">
        <Skeleton width="36%" height={11} /><Skeleton width="68%" height={25} /><SkeletonLines /><Skeleton className="af-sk-button" />
      </div>)}
  </div>;
}

export function SkeletonPasses({ dining }: { dining?: boolean }) {
  return <div className={dining ? "af-dining-bookings" : "af-pass-grid"}>
    {[0, 1, 2, 3].map(index => dining
      ? <div key={index} className="af-panel af-sk-stack"><Skeleton width="65%" height={24} /><SkeletonLines widths={["55%", "42%"]} /><Skeleton className="af-sk-button" /></div>
      : <div key={index} className="af-pass-ticket">
        <div className="af-pass-ticket-body af-sk-stack"><Skeleton width="40%" height={19} /><Skeleton width="78%" height={23} /><Skeleton width="55%" height={13} /></div>
        <div className="af-pass-ticket-stub"><Skeleton width="34%" height={13} /><Skeleton width={17} height={17} /></div>
      </div>)}
  </div>;
}

export function SkeletonQr({ size = 170 }: { size?: number }) {
  return <Skeleton width={size} className="af-sk-qr" />;
}

export function CheckoutSkeleton({ embedded = false }: { embedded?: boolean }) {
  const body = <div className="af-checkout-grid">
    <div className="af-checkout-details">
      <div className="af-panel af-sk-stack">
        <Skeleton width={36} height={36} className="af-sk-input" />
        <Skeleton width="58%" height={26} /><SkeletonLines widths={["87%", "68%"]} />
        <SkeletonFields count={1} /><Skeleton className="af-sk-button" />
      </div>
    </div>
    <div className="af-panel af-checkout-summary">
      <Skeleton width="60%" height={28} />
      <div className="af-workflow-event af-sk-event-row">
        <Skeleton className="af-sk-event-thumb" />
        <div className="af-sk-stack"><Skeleton width="82%" height={20} /><SkeletonLines widths={["62%", "74%"]} /></div>
      </div>
      <SkeletonRows count={2} />
    </div>
  </div>;

  if (embedded) return <LoadingArea label="Loading your ticket selection">{body}</LoadingArea>;
  return <main className="af-checkout-page">
    <LoadingArea label="Loading checkout">
      <div className="af-checkout-intro"><div className="af-wrap af-sk-stack">
        <Skeleton width={115} height={15} /><Skeleton width="34%" className="af-sk-h1" />
        <div className="af-sk-pills">{[0, 1, 2].map(step => <Skeleton key={step} width={75} height={24} className="af-sk-pill" />)}</div>
      </div></div>
      <div className="af-wrap af-checkout-body">{body}</div>
    </LoadingArea>
  </main>;
}

export function TicketSkeleton({ confirmation = false }: { confirmation?: boolean }) {
  return <main className="af-wrap af-section">
    <LoadingArea label={confirmation ? "Loading your confirmation" : "Loading your booking"}>
      <div className="af-sk-stack">
        <Skeleton width={112} height={18} className="af-sk-pill" />
        <Skeleton width="77%" className="af-sk-h1" />
        {confirmation ? <div className="af-panel af-stack af-confirmation">
          <Skeleton width="45%" height={27} /><SkeletonQr /><SkeletonRows count={1} /><Skeleton className="af-sk-button" />
        </div> : <div className="af-workflow-split">
          <div className="af-stack">
            <div className="af-panel af-workflow-event af-sk-event-row">
              <Skeleton className="af-sk-event-thumb" />
              <div className="af-sk-stack"><Skeleton width="72%" height={20} /><SkeletonLines /></div>
            </div>
            <div className="af-panel"><Skeleton width="48%" height={24} /><SkeletonRows count={2} /></div>
          </div>
          <div className="af-panel af-stack af-pass-card"><Skeleton width="48%" height={27} /><SkeletonQr size={220} /><Skeleton width="62%" height={12} /></div>
        </div>}
      </div>
    </LoadingArea>
  </main>;
}
