"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import { ArrowUpRight, Menu, X } from "lucide-react";
import { TabRail } from "@/components/motion/tab-rail";

export function HeaderNavigation({ links, children }: {
  links: readonly (readonly [string, string])[];
  children: ReactNode;
}) {
  const pathname = usePathname();
  const menu = useRef<HTMLDetailsElement>(null);
  const toggle = useRef<HTMLElement>(null);

  useEffect(() => {
    function dismiss(event: PointerEvent) {
      const details = menu.current;
      if (details?.open && event.target instanceof Node && !details.contains(event.target)) details.open = false;
    }
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, []);

  function current(href: string) {
    if (pathname === href) return "page";
    if (pathname.startsWith(`${href}/`)) return "location";
  }

  const mobileLinks = [...links, ["/host", "Host an event"] as const];

  return <>
    <TabRail className="af-primary-nav" label="Main navigation" group="header">
      {links.map(([href, label]) => <Link key={href} href={href} aria-current={current(href)}>
        <span className="af-nav-text">{label}</span>
      </Link>)}
    </TabRail>
    <div className="af-header-actions">
      {children}
      <details ref={menu} className="af-mobile-nav" onKeyDown={event => {
        if (event.key !== "Escape" || !event.currentTarget.open) return;
        event.preventDefault();
        event.currentTarget.open = false;
        toggle.current?.focus();
      }}>
        <summary ref={toggle} aria-label="Site menu"><span className="af-morph-icon" aria-hidden="true"><Menu size={20} /><X size={20} /></span></summary>
        <nav aria-label="Mobile navigation">
          {mobileLinks.map(([href, label]) => <Link key={href} href={href} aria-current={current(href)} onNavigate={() => {
            if (menu.current) menu.current.open = false;
          }}>
            <span className="af-nav-text">{label}</span><ArrowUpRight size={16} aria-hidden="true" />
          </Link>)}
        </nav>
      </details>
    </div>
  </>;
}
