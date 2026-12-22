"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { usePathname, useRouter } from "next/navigation";
import { useActionState, useCallback, useId, useRef, useState, type ReactNode } from "react";
import { X } from "lucide-react";
import { signInCustomer } from "@/app/passes/actions";
import { customerLoginPath, customerReturnPath } from "@/shared/customer-paths";
import { Feedback } from "@/components/forms/forms";
import { showDialogFrom } from "@/components/motion/dialog-origin";
import { ProgressButton } from "@/components/ui/progress-button";
import { LoadingArea, Skeleton } from "@/components/ui/skeleton";

const OtpVerification = dynamic(() => import("./otp-verification").then(module => module.OtpVerification), {
  loading: () => <LoadingArea label="Opening code verification">
    <div className="af-sk-stack"><Skeleton width="58%" height={29} /><Skeleton height={54} className="af-sk-input" /><Skeleton className="af-sk-button" /></div>
  </LoadingArea>,
});

export function CustomerSignIn({ next, titleId, onSignedIn, checkout = false }: { next: string; titleId?: string; onSignedIn?: () => void; checkout?: boolean }) {
  const defaultTitleId = useId();
  const router = useRouter();
  const heading = titleId ?? defaultTitleId;
  const [result, action, pending] = useActionState(signInCustomer, {});
  const [email, setEmail] = useState("");
  const [resendFrom, setResendFrom] = useState<string>();
  const onVerified = useCallback(() => {
    if (onSignedIn) onSignedIn();
    else if (!checkout) router.push(customerReturnPath(next));
    router.refresh();
  }, [checkout, next, onSignedIn, router]);
  const verifying = Boolean(result.email && result.challenge);

  return <section className="af-panel af-customer-signin" data-otp={verifying} aria-labelledby={heading}>
    {result.email && result.challenge ? <OtpVerification key={result.challenge} email={result.email} challenge={result.challenge}
      next={next} heading={heading} action={action} pending={pending} error={result.error}
      resent={Boolean(resendFrom && resendFrom !== result.challenge)}
      onResend={() => setResendFrom(result.challenge)} onVerified={onVerified} /> : <>
      <h2 id={heading} tabIndex={checkout ? -1 : undefined}>{checkout ? "Verify your email" : "Sign in with email"}</h2>
      <p>{checkout ? "We’ll send a code to the email where you’ll receive your tickets." : "We’ll email you a one-time code."}</p>
      <form action={action} className="af-form" onSubmit={() => {
        setResendFrom(undefined);
        void import("./otp-verification").catch(() => undefined);
      }}>
        <input type="hidden" name="next" value={next} />
        <label>Email address<input name="email" type="email" autoComplete="email" required maxLength={254}
          value={email} onChange={event => setEmail(event.target.value)} autoFocus={Boolean(email)} placeholder="you@example.com" /></label>
        <Feedback result={result} />
        <ProgressButton name="intent" value="send" pending={pending} busyLabel="Sending…">Email me a code</ProgressButton>
      </form>
    </>}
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
        showDialogFrom(modal, event.currentTarget);
      }
    }}>{children}</Link>
    <dialog ref={dialog} className="af-ticket-dialog af-signin-dialog" aria-labelledby={titleId}
      onClose={event => { if (!event.currentTarget.open) setFormVersion(version => version + 1); }}
      onClick={event => { if (event.target === event.currentTarget) close(); }}>
      <CustomerSignIn key={formVersion} next={returnTo} titleId={titleId} onSignedIn={close} />
      <button className="af-signin-close" type="button" aria-label="Close sign-in" onClick={close}><X size={19} aria-hidden="true" /></button>
    </dialog>
  </>;
}
