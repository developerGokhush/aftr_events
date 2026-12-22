"use client";

import { useEffect, useRef, type ReactNode } from "react";
import Link from "next/link";
import { motion, useSpring } from "motion/react";
import { gentleSpring, motionQuery } from "./tokens";

export function MagneticLink({ href, className, children }: { href: string; className: string; children: ReactNode }) {
  const x = useSpring(0, gentleSpring);
  const y = useSpring(0, gentleSpring);
  const innerX = useSpring(0, gentleSpring);
  const innerY = useSpring(0, gentleSpring);
  const enabled = useRef(false);
  function reset() {
    x.set(0); y.set(0); innerX.set(0); innerY.set(0);
  }

  useEffect(() => {
    const preference = window.matchMedia(`${motionQuery} and (hover: hover) and (pointer: fine)`);
    function sync() {
      enabled.current = preference.matches;
      if (!preference.matches) for (const value of [x, y, innerX, innerY]) value.jump(0);
    }
    sync();
    preference.addEventListener("change", sync);
    return () => preference.removeEventListener("change", sync);
  }, [x, y, innerX, innerY]);

  return <Link href={href} className={`${className} af-magnetic-link`} onPointerMove={event => {
    if (event.pointerType !== "mouse" || !enabled.current) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const horizontal = (event.clientX - bounds.left) / bounds.width * 2 - 1;
    const vertical = (event.clientY - bounds.top) / bounds.height * 2 - 1;
    x.set(horizontal * 5); y.set(vertical * 3);
    innerX.set(horizontal * 8); innerY.set(vertical * 4);
  }} onPointerLeave={reset} onPointerCancel={reset} onPointerDown={reset} onBlur={reset}>
    <motion.span className="af-magnetic-surface" style={{ x, y }} aria-hidden="true" />
    <motion.span className="af-magnetic-label" style={{ x: innerX, y: innerY }}>{children}</motion.span>
  </Link>;
}
