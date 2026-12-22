"use client";

import { useEffect, useRef, useState } from "react";
import { animate } from "motion";
import { easeOut, motionQuery } from "./tokens";

export function AnimatedNumber({ value, maximumFractionDigits = 0 }: { value: number; maximumFractionDigits?: number }) {
  const output = useRef<HTMLSpanElement>(null);
  const current = useRef(value);
  const [initial] = useState(value);
  const number = new Intl.NumberFormat("en-IN", { maximumFractionDigits });

  useEffect(() => {
    const preference = window.matchMedia(motionQuery);
    const format = new Intl.NumberFormat("en-IN", { maximumFractionDigits });
    function show(amount: number) {
      current.current = amount;
      if (output.current) output.current.textContent = format.format(amount);
    }
    if (value === current.current || !preference.matches) {
      show(value);
      return;
    }
    const effect = animate(current.current, value, { duration: 0.28, ease: easeOut, onUpdate: show });
    const sync = () => { effect.stop(); show(value); };
    preference.addEventListener("change", sync);
    return () => { effect.stop(); preference.removeEventListener("change", sync); };
  }, [value, maximumFractionDigits]);

  return <span className="af-animated-number">
    <span className="sr-only">{number.format(value)}</span>
    <span aria-hidden="true" ref={output}>{number.format(initial)}</span>
  </span>;
}
