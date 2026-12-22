"use client";

import { useEffect, useRef, type ReactNode } from "react";

export function CityStripMotion({ children }: { children: ReactNode }) {
  const strip = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = strip.current;
    if (!element || !("IntersectionObserver" in window)) return;

    // Observe this strip after its own hydration, which can finish after the root layout.
    const observer = new IntersectionObserver(entries => {
      const entry = entries.at(-1);
      if (entry) element.toggleAttribute("data-af-offscreen", !entry.isIntersecting);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return <div ref={strip} className="af-city-strip">{children}</div>;
}
