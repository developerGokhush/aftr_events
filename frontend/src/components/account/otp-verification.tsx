"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { motion } from "motion/react";
import { gentleSpring } from "@/components/motion/tokens";
import { useMotionPreference } from "@/components/motion/use-motion-preference";
import type { CustomerSignInResult } from "@/shared/aftr-forms";

const digits = 6;
const resendSeconds = 60;
const slots = Array.from({ length: digits }, (_, index) => index);

type Verification = { phase: "entry" | "verifying" | "verified" } | { phase: "incorrect" | "error"; message: string };

export function OtpVerification({ email, challenge, next, heading, action, pending, error, resent, onResend, onVerified }: {
  email: string; challenge: string; next: string; heading: string; action: (form: FormData) => void;
  pending: boolean; error?: string; resent: boolean; onResend: () => void; onVerified: () => void;
}) {
  const inputId = useId();
  const input = useRef<HTMLInputElement>(null);
  const verifyButton = useRef<HTMLButtonElement>(null);
  const request = useRef<AbortController | null>(null);
  const automatic = useRef("");
  const allowMotion = useMotionPreference();
  const [code, setCode] = useState("");
  const [selection, setSelection] = useState([0, 0]);
  const [verification, setVerification] = useState<Verification>({ phase: "entry" });
  const [resendAt] = useState(() => Date.now() + resendSeconds * 1000);
  const [seconds, setSeconds] = useState(resendSeconds);
  const checking = verification.phase === "verifying";
  const verified = verification.phase === "verified";
  const locked = pending || checking || verified;
  const message = "message" in verification ? verification.message : error;

  useEffect(() => () => request.current?.abort(), []);

  useEffect(() => {
    function tick() {
      const remaining = Math.max(0, Math.ceil((resendAt - Date.now()) / 1000));
      setSeconds(remaining);
      if (!remaining) window.clearInterval(timer);
    }
    const timer = window.setInterval(tick, 1000);
    tick();
    return () => window.clearInterval(timer);
  }, [resendAt]);

  useEffect(() => {
    if (!verified) return;
    const timer = window.setTimeout(onVerified, allowMotion ? 720 : 160);
    return () => window.clearTimeout(timer);
  }, [allowMotion, onVerified, verified]);

  useEffect(() => {
    if (verification.phase === "incorrect") {
      input.current?.focus({ preventScroll: true });
      input.current?.select();
    }
  }, [verification.phase]);

  useEffect(() => {
    if (locked || verification.phase !== "entry" || code.length !== digits || automatic.current === code) return;
    const button = verifyButton.current;
    if (!button?.form) return;
    automatic.current = code;
    button.form.requestSubmit(button);
  }, [code, locked, verification.phase]);

  function syncSelection(field: HTMLInputElement) {
    const start = field.selectionStart ?? field.value.length;
    setSelection([start, field.selectionEnd ?? start]);
  }

  function editCode(value: string, caret: number) {
    setCode(value);
    setSelection([caret, caret]);
    automatic.current = "";
    setVerification({ phase: "entry" });
  }

  async function verify(event: FormEvent<HTMLFormElement>) {
    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    if (submitter && submitter.value !== "verify") {
      if (locked || (submitter.value === "resend" && seconds > 0)) event.preventDefault();
      else if (submitter.value === "resend") onResend();
      return;
    }
    event.preventDefault();
    if (locked || request.current || code.length !== digits) return;
    const controller = new AbortController();
    request.current = controller;
    setVerification({ phase: "verifying" });
    try {
      const response = await fetch("/api/customer-otp", {
        method: "POST",
        body: new URLSearchParams({ email, challenge, code }),
        signal: controller.signal,
      });
      const result: CustomerSignInResult = await response.json();
      if (controller.signal.aborted) return;
      if (response.ok && result.signedIn) {
        input.current?.blur();
        setVerification({ phase: "verified" });
      } else if (result.error === "That code is invalid or expired. Try again or request a new code.") {
        setVerification({ phase: "incorrect", message: "That code is incorrect or expired. Try again." });
      } else {
        setVerification({ phase: "error", message: result.error || "We couldn’t verify the code. Try again." });
      }
    } catch {
      if (!controller.signal.aborted) setVerification({ phase: "error", message: "We couldn’t verify the code. Try again." });
    } finally {
      if (request.current === controller) request.current = null;
    }
  }

  const active = Math.min(selection[0], digits - 1);

  return <form className="af-otp-form" action={action} onSubmit={verify}>
    <input type="hidden" name="email" value={email} />
    <input type="hidden" name="challenge" value={challenge} />
    <input type="hidden" name="next" value={next} />
    <h2 id={heading}>Enter the code</h2>
    <div className="af-otp-destination" id={`${inputId}-sent`}>
      <p>Sent to <strong>{email}</strong></p>
      <button type="submit" name="intent" value="reset" formNoValidate disabled={locked} data-verified={verified}>Edit email</button>
    </div>

    <div className="af-otp-stage" data-phase={verification.phase}>
      <div className="af-otp-field" data-error={verification.phase === "incorrect" || undefined}>
        <label htmlFor={inputId} className="sr-only">Six-digit verification code</label>
        <input ref={input} className="af-otp-input" id={inputId} name="code" type="text" autoComplete="one-time-code"
          inputMode="numeric" enterKeyHint="done" pattern="[0-9]{6}" maxLength={digits} required autoFocus
          readOnly={locked} tabIndex={verified ? -1 : undefined} aria-hidden={verified || undefined}
          aria-invalid={verification.phase === "incorrect" || undefined}
          aria-describedby={message ? `${inputId}-sent ${inputId}-error` : `${inputId}-sent`}
          value={code} onChange={event => {
            const field = event.currentTarget;
            const raw = field.value;
            const value = raw.replace(/[^0-9]/g, "").slice(0, digits);
            const caret = raw.slice(0, field.selectionStart ?? raw.length).replace(/[^0-9]/g, "").length;
            if (raw !== value) {
              field.value = value;
              field.setSelectionRange(caret, caret);
            }
            if (value === code) return;
            editCode(value, caret);
          }} onSelect={event => syncSelection(event.currentTarget)} onFocus={event => syncSelection(event.currentTarget)}
          onKeyDown={event => {
            if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
            event.preventDefault();
            const button = verifyButton.current;
            if (!locked && button) button.form?.requestSubmit(button);
          }}
          onClick={event => {
            const field = event.currentTarget;
            if (event.detail !== 1 || event.shiftKey || field.selectionStart !== field.selectionEnd || locked) return;
            const bounds = field.getBoundingClientRect();
            const index = Math.max(0, Math.min(code.length, Math.floor((event.clientX - bounds.left) / bounds.width * digits)));
            field.setSelectionRange(index, index);
            syncSelection(field);
          }} onPaste={event => {
            if (locked) return;
            event.preventDefault();
            const pasted = event.clipboardData.getData("text").replace(/[\s-]/g, "");
            if (!/^[0-9]{1,6}$/.test(pasted)) return;
            const field = event.currentTarget;
            const start = field.selectionStart ?? code.length;
            const end = field.selectionEnd ?? start;
            const whole = pasted.length === digits;
            const value = (whole ? pasted : code.slice(0, start) + pasted + code.slice(end)).slice(0, digits);
            const caret = whole ? digits : Math.min(start + pasted.length, value.length);
            field.value = value;
            field.setSelectionRange(caret, caret);
            editCode(value, caret);
          }} />
        <div className="af-otp-slots" aria-hidden="true">
          {slots.map(index => <span className="af-otp-slot" key={index} data-active={active === index}
            data-selected={index >= selection[0] && index < selection[1]}>
            {code[index] && <motion.span key={code[index]} initial={allowMotion ? { opacity: .45, scale: .84 } : false}
              animate={{ opacity: 1, scale: 1 }} transition={allowMotion ? gentleSpring : { duration: 0 }}>{code[index]}</motion.span>}
          </span>)}
        </div>
      </div>
      {verified && <div className="af-otp-verified" role="status">
        <svg viewBox="0 0 40 40" fill="none" aria-hidden="true"><path d="m11 20 6 6 12-12" pathLength="1" /></svg>
        <span>Verified</span>
      </div>}
    </div>
    <div className="af-otp-status">
      {checking && <span className="af-otp-verifying" role="status"><span aria-hidden="true" /> Verifying code…</span>}
      {!checking && !verified && message && <p className="af-otp-error" id={`${inputId}-error`} role="alert">{message}</p>}
      {!checking && !verified && !message && resent && <p role="status">A new code was sent.</p>}
    </div>

    <div className="af-otp-actions" data-verified={verified}>
      <button ref={verifyButton} type="submit" name="intent" value="verify" className="af-button af-black" disabled={locked}>Verify code</button>
      <p className="af-otp-help">Check your spam or junk folder.</p>
      <div className="af-otp-resend">
        <button type="submit" name="intent" value="resend" formNoValidate disabled={locked || seconds > 0}>
          {seconds > 0 ? `Resend in ${seconds}s` : pending ? "Sending…" : "Resend code"}
        </button>
      </div>
    </div>
  </form>;
}
