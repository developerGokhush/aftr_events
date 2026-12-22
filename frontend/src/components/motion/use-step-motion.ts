"use client";

import { useLayoutEffect, useRef } from "react";
import { animate } from "motion/mini";
import { easeOut, motionQuery } from "./tokens";

export function useStepMotion(step: number) {
  const root = useRef<HTMLDivElement>(null);
  const previous = useRef(step);

  useLayoutEffect(() => {
    const from = previous.current;
    previous.current = step;
    if (from === step) return;
    const panel = root.current?.querySelector<HTMLElement>('[data-af-step-panel]:not([hidden])');
    if (!panel) return;

    const heading = panel.querySelector<HTMLElement>("h2");
    if (heading && document.activeElement === document.body) heading.focus({ preventScroll: true });

    const preference = window.matchMedia(motionQuery);
    if (!preference.matches || !Element.prototype.animate) return;
    const effect = animate(panel, { translate: [from < step ? "12px 0" : "-12px 0", "0 0"], opacity: [0.64, 1] }, {
      duration: 0.26, ease: easeOut,
    });
    function clearStyles() {
      panel?.style.removeProperty("translate");
      panel?.style.removeProperty("opacity");
    }
    function cancel() {
      effect.cancel();
      clearStyles();
    }
    void effect.finished.then(clearStyles);
    preference.addEventListener("change", cancel);
    return () => {
      cancel();
      preference.removeEventListener("change", cancel);
    };
  }, [step]);

  return root;
}
