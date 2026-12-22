"use client";

import { useEffect, useId, useRef } from "react";
import { LogOut } from "lucide-react";
import { ProgressButton } from "./progress-button";

const holdMs = 720;

export function HoldConfirm({ pending }: { pending: boolean }) {
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const button = useRef<HTMLButtonElement>(null);
  const hint = useId();

  function reset() {
    clearTimeout(timer.current);
    timer.current = undefined;
    button.current?.removeAttribute("data-holding");
  }

  useEffect(() => {
    window.addEventListener("blur", reset);
    return () => {
      window.removeEventListener("blur", reset);
      reset();
    };
  }, []);

  return <div className="af-hold-confirm">
    <ProgressButton ref={button} className="af-button af-outline af-hold-button" pending={pending} busyLabel="Signing out…"
      aria-describedby={hint} onPointerDown={event => {
        if (!event.isPrimary || event.button !== 0 || timer.current !== undefined) return;
        const control = event.currentTarget;
        control.setPointerCapture(event.pointerId);
        control.setAttribute("data-holding", "");
        timer.current = setTimeout(() => {
          reset();
          control.form?.requestSubmit(control);
        }, holdMs);
      }} onPointerMove={event => {
        if (timer.current === undefined) return;
        const bounds = event.currentTarget.getBoundingClientRect();
        if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) reset();
      }} onPointerUp={reset} onPointerCancel={reset} onLostPointerCapture={reset} onBlur={reset}
      onClick={event => { if (event.detail > 0) event.preventDefault(); }}>
      <LogOut size={16} aria-hidden="true" /> Confirm sign-out
    </ProgressButton>
    <p id={hint} className="af-hold-hint">Press and hold, or confirm with Enter or Space.</p>
  </div>;
}
