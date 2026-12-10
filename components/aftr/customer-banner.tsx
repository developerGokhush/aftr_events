import type { ReactNode } from "react";

export function CustomerBanner({ title, text, icon, children }: { title: string; text: string; icon: ReactNode; children?: ReactNode }) {
  return <section className="af-customer-banner">
    <div className="af-wrap af-customer-banner-inner">
      <div className="af-customer-banner-copy"><h1>{title}</h1><p>{text}</p>{children}</div>
      <div className="af-customer-banner-mark" aria-hidden="true">{icon}</div>
    </div>
  </section>;
}
