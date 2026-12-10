"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useActionState, useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { ArrowRight, Info, Mail, ShieldCheck, X } from "lucide-react";
import { signInCustomer } from "@/app/passes/actions";
import { customerLoginPath } from "@/lib/customer-paths";
import { Feedback } from "./forms";

export function CustomerSignIn({ next, titleId, onSignedIn, checkout = false }: { next: string; titleId?: string; onSignedIn?: () => void; checkout?: boolean }) {
  const defaultTitleId = useId();
  const heading = titleId ?? defaultTitleId;
  const [result, action, pending] = useActionState(signInCustomer, {});
  useEffect(() => {
    if (result.signedIn) onSignedIn?.();
  }, [result.signedIn, onSignedIn]);

  return <section className="af-panel af-customer-signin" aria-labelledby={heading}>
    <span className="af-icon-block af-lime">{result.email ? <ShieldCheck size={20} aria-hidden="true" /> : <Mail size={20} aria-hidden="true" />}</span>
    <h2 id={heading}>{result.email ? "Enter your code" : checkout ? "Verify your email" : "Sign in with email"}</h2>
    {!result.email && (checkout ? <p>We’ll send a one-time code to the address where you’ll receive your tickets.</p> : onSignedIn && <p>We’ll email you a one-time code.</p>)}
    <form action={action} className="af-form">
      <input type="hidden" name="next" value={next} />
      {(onSignedIn || checkout) && <input type="hidden" name="inline" value="true" />}
      {result.email ? <>
        <p className="af-customer-email">Code sent to <strong>{result.email}</strong></p>
        <input type="hidden" name="email" value={result.email} />
        <input type="hidden" name="challenge" value={result.challenge} />
        <label>One-time code<input name="code" type="text" autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}" minLength={6} maxLength={6} required autoFocus /></label>
        <Feedback result={result} />
        <button className="af-button af-black" name="intent" value="verify" disabled={pending}>{checkout ? "Verify email" : "Verify and sign in"} <ArrowRight size={16} /></button>
        <p className="af-otp-help"><Info size={17} aria-hidden="true" /><span>Before resending, check your <strong>Spam or Junk</strong> folder for the code.</span></p>
        <div className="af-customer-secondary">
          <button type="submit" name="intent" value="resend" formNoValidate disabled={pending}>Resend code</button>
          <button type="submit" name="intent" value="reset" formNoValidate disabled={pending}>Use a different email</button>
        </div>
      </> : <>
        <label>Email address<input name="email" type="email" autoComplete="email" required maxLength={254} placeholder="you@example.com" /></label>
        <Feedback result={result} />
        <button className="af-button af-black" name="intent" value="send" disabled={pending}>{pending ? "Sending…" : "Email me a code"} <ArrowRight size={16} /></button>
      </>}
    </form>
  </section>;
}

export function CustomerSignInLink({ children, className, onOpen }: { children: ReactNode; className?: string; onOpen?: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const returnTo = usePathname();
  const [formVersion, setFormVersion] = useState(0);
  const close = useCallback(() => dialog.current?.close(), []);

  return <>
    <Link className={className} href={customerLoginPath(returnTo)} prefetch={false} aria-haspopup="dialog" onClick={event => {
      const modal = dialog.current;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || typeof modal?.showModal !== "function") return;
      event.preventDefault();
      onOpen?.();
      if (!modal.open) {
        event.currentTarget.focus();
        modal.showModal();
      }
    }}>{children}</Link>
    <dialog ref={dialog} className="af-ticket-dialog af-signin-dialog" aria-labelledby={titleId}
      onClose={() => setFormVersion(version => version + 1)}
      onClick={event => { if (event.target === event.currentTarget) close(); }}>
      <CustomerSignIn key={formVersion} next={returnTo} titleId={titleId} onSignedIn={close} />
      <button className="af-signin-close" type="button" aria-label="Close sign-in" onClick={close}><X size={19} aria-hidden="true" /></button>
    </dialog>
  </>;
}
