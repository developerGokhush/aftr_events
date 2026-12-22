"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowRight, CalendarDays, Check, CreditCard, LockKeyhole, MapPin, Tag, Ticket, UserRound } from "lucide-react";
import { BackLink } from "@/components/ui/back-link";
import { ProgressButton } from "@/components/ui/progress-button";
import { useStepMotion } from "@/components/motion/use-step-motion";
import { changeCheckoutEmail, saveCheckoutProfile } from "@/app/events/[eventId]/checkout/actions";
import { CustomerSignIn } from "@/components/account/customer-sign-in";
import { CheckoutSkeleton } from "@/components/ui/skeleton";
import { EmptyState, LoadError } from "@/components/ui/states";
import { MediaImage } from "@/components/ui/media-image";
import { money } from "@/shared/aftr-model";
import { checkoutAttendee, type CartDraft, type CartEntry, type CheckoutQuote } from "@/shared/checkout-values";
import { updateCheckoutCart } from "./checkout-cart";

type Selection = { id: string; quantity: number }[];
type Proof = { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string };
type Confirmation = { confirmation: string; razorpayData?: Proof };
type Gateway = new (options: {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  timeout: number;
  prefill: { name: string; email: string; contact: string };
  theme: { color: string };
  handler: (proof: Proof) => void;
  modal: { ondismiss: () => void };
}) => { open: () => void };

let gatewayRequest: Promise<Gateway> | undefined;

function checkoutGateway(): Promise<Gateway> {
  const gateway = () => (window as Window & { Razorpay?: Gateway }).Razorpay;
  const ready = gateway();
  if (ready) return Promise.resolve(ready);
  return gatewayRequest ??= new Promise<Gateway>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.referrerPolicy = "no-referrer";
    script.async = true;
    const timeout = window.setTimeout(failed, 12_000);
    function failed() {
      clearTimeout(timeout);
      script.remove();
      reject(new Error("Razorpay couldn’t load. Check your connection or site blocker, then try again."));
    }
    script.onerror = failed;
    script.onload = () => {
      const constructor = gateway();
      if (!constructor) return failed();
      clearTimeout(timeout);
      resolve(constructor);
    };
    document.head.append(script);
  }).catch(error => {
    gatewayRequest = undefined;
    throw error;
  });
}

const currency = (paise: number) => money(paise / 100);

function OrderSummary({ quote }: { quote: CheckoutQuote }) {
  const { event, tickets, coupon, totals } = quote;
  return <aside className="af-panel af-checkout-summary" id="checkout-summary" aria-label="Order summary">
    <h2>Order summary</h2>
    <div className="af-workflow-event af-checkout-event">
      <MediaImage src={event.image} alt="" width={76} height={82} />
      <div>
        <h3>{event.name}</h3>
        {(event.date || event.time) && <p><CalendarDays size={14} aria-hidden="true" /> {[event.date, event.time].filter(Boolean).join(" · ")}</p>}
        {event.venue && <p><MapPin size={14} aria-hidden="true" /> {event.venue}</p>}
      </div>
    </div>
    <ul className="af-workflow-list">
      {tickets.map(ticket => <li key={ticket.id}>
        <span><strong>{ticket.name}</strong><small>{ticket.quantity} × {currency(Math.round(ticket.price * 100))}{ticket.ticket_value > 1 ? ` · Admits ${ticket.ticket_value} per ticket` : ""}</small></span>
        <strong>{currency(Math.round(ticket.price * 100) * ticket.quantity)}</strong>
      </li>)}
    </ul>
    <dl className="af-checkout-prices" aria-live="polite">
      <div><dt>Ticket subtotal</dt><dd>{currency(totals.subtotal)}</dd></div>
      {coupon && <div className="af-checkout-saving"><dt>Discount ({coupon.name})</dt><dd>−{currency(totals.discount)}</dd></div>}
      {totals.gst > 0 && <div><dt>GST</dt><dd>{currency(totals.gst)}</dd></div>}
      {totals.platformFee > 0 && <div><dt>Platform fee</dt><dd>{currency(totals.platformFee)}</dd></div>}
      {totals.paymentFee > 0 && <div><dt>Payment fee</dt><dd>{currency(totals.paymentFee)}</dd></div>}
      <div className="af-checkout-total"><dt>Total payable</dt><dd>{currency(totals.total)}</dd></div>
    </dl>
  </aside>;
}

export default function CheckoutForm({ eventId, email, name, phone, profileUnavailable, customerId, savedCart, resume, cartUnavailable }: {
  eventId: string; email?: string; name: string; phone: string; profileUnavailable: boolean;
  customerId?: string; savedCart?: CartEntry; resume: boolean; cartUnavailable?: boolean;
}) {
  const router = useRouter();
  const eventHref = `/events/${eventId}`;
  const pendingKey = `checkout_confirmation:${eventId}:${customerId ?? "guest"}`;
  const cartLinks = "/passes?view=cart";
  const [selection, setSelection] = useState<Selection>([]);
  const [attempt, setAttempt] = useState("");
  const [quote, setQuote] = useState<CheckoutQuote | null>(null);
  const [loadError, setLoadError] = useState<{ retryable: boolean; text?: string }>();
  const [emptySelection, setEmptySelection] = useState(false);
  const [retry, setRetry] = useState(0);
  const [attendee, setAttendee] = useState<ReturnType<typeof checkoutAttendee>>(null);
  const [editingDetails, setEditingDetails] = useState(false);
  const [detailError, setDetailError] = useState("");
  const [profileSaveError, setProfileSaveError] = useState("");
  const [profileSaving, setProfileSaving] = useState(false);
  const [coupon, setCoupon] = useState("");
  const [couponError, setCouponError] = useState<{ text?: string; retryCode?: string }>();
  const [couponBusy, setCouponBusy] = useState(false);
  const [paymentError, setPaymentError] = useState("");
  const [acceptedEventTerms, setAcceptedEventTerms] = useState<string>();
  const [pending, setPending] = useState<Confirmation | null>(null);
  const [paymentStarted, setPaymentStarted] = useState(savedCart?.status === "payment_started");
  const [stage, setStage] = useState<"idle" | "starting" | "gateway" | "confirming">("idle");
  const [saveError, setSaveError] = useState("");
  const [saving, setSaving] = useState(false);
  const cartQueue = useRef<Promise<unknown>>(Promise.resolve());
  const profileRequest = useRef(false);
  const starting = useRef(false);
  const confirming = useRef(false);

  useEffect(() => {
    if (!email) return;
    const restore = window.requestAnimationFrame(() => {
      try {
        const saved = sessionStorage.getItem(pendingKey);
        if (saved) setPending(JSON.parse(saved));
      } catch {
        // A fresh quote can still restore the selected tickets.
      }
    });
    return () => window.cancelAnimationFrame(restore);
  }, [email, pendingKey]);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        let stored: unknown;
        let storedAttempt: string | null = null;
        try {
          stored = JSON.parse(sessionStorage.getItem("checkout_tickets") || "[]");
          storedAttempt = sessionStorage.getItem("checkout_attempt");
        } catch { /* The account cart can still be loaded. */ }
        const localTickets = Array.isArray(stored) && stored.length && stored.every(ticket => ticket?.event_id === eventId)
          ? stored.map(({ id, quantity }) => ({ id, quantity })) as Selection : null;
        const cart = savedCart && (resume || !localTickets || savedCart.attempt === storedAttempt || savedCart.status !== "saved") ? savedCart : null;
        const tickets = cart?.tickets ?? (resume ? null : localTickets);
        if (!tickets) {
          setEmptySelection(true);
          return;
        }
        const reference = cart?.attempt || storedAttempt || crypto.randomUUID();
        try {
          sessionStorage.setItem("checkout_tickets", JSON.stringify(tickets.map(ticket => ({ ...ticket, event_id: eventId }))));
          sessionStorage.setItem("checkout_attempt", reference);
        } catch { /* Checkout can continue with its in-memory selection. */ }
        setAttempt(reference);
        setSelection(tickets);
        if (cart?.attendee) setAttendee(cart.attendee);
        const requestQuote = (coupon?: string) => fetch("/api/checkout-quote", {
          method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ eventId, tickets, coupon }), signal: controller.signal,
        });
        let response = await requestQuote(email ? cart?.coupon : undefined);
        if (cart?.coupon && response.status === 400) {
          if (!controller.signal.aborted) setCouponError({ text: "Your saved coupon is no longer available." });
          response = await requestQuote();
        }
        const data = await response.json();
        if (!response.ok) {
          if (!controller.signal.aborted) setLoadError({ retryable: response.status >= 500 || response.status === 429, text: data.error });
          return;
        }
        if (!controller.signal.aborted) {
          setQuote(data);
          if (email && !cart && !cartUnavailable) {
            cartQueue.current = cartQueue.current.then(() => updateCheckoutCart({ action: "save", eventId, attempt: reference, tickets })).catch(() => undefined);
          }
        }
      } catch {
        if (!controller.signal.aborted) setLoadError({ retryable: true });
      }
    }
    void load();
    return () => controller.abort();
  }, [email, eventId, retry, savedCart, resume, cartUnavailable]);

  function saveProgress(update: Pick<CartDraft, "attendee" | "coupon">, stay = true, reference = attempt) {
    if (!email || !reference || !selection.length) return;
    if (!stay) setSaving(true);
    const result = cartQueue.current.then(() => updateCheckoutCart({ action: "save", eventId, attempt: reference, tickets: selection, ...update }));
    cartQueue.current = result.catch(() => undefined);
    void result.then(result => {
      if (!result.ok) throw new Error(result.error || "We couldn’t save this booking.");
      setSaveError("");
      if (result.bookingId) router.replace(`/bookings/${result.bookingId}`);
      else if (!stay) router.push(cartLinks);
    }).catch(error => {
      setSaveError(error instanceof Error ? error.message : "We couldn’t save this booking. Try again.");
    }).finally(() => { if (!stay) setSaving(false); });
  }

  async function persistAttendee(details: NonNullable<ReturnType<typeof checkoutAttendee>>) {
    if (!customerId || profileRequest.current) return false;
    profileRequest.current = true;
    setProfileSaving(true);
    setProfileSaveError("");
    try {
      const fields = new FormData();
      fields.set("name", details.name);
      fields.set("phone", details.phone);
      const result = await saveCheckoutProfile(customerId, fields);
      if (result.sessionChanged) {
        setEditingDetails(true);
        setDetailError(result.error ?? "Verify your email again to continue.");
        router.refresh();
        return false;
      }
      if (result.error) setProfileSaveError("Your details couldn’t be saved to your profile. You can still use them for this booking.");
    } catch {
      setProfileSaveError("Your details couldn’t be saved to your profile. You can still use them for this booking.");
    } finally {
      profileRequest.current = false;
      setProfileSaving(false);
    }
    return true;
  }

  async function saveAttendee(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const details = checkoutAttendee(fields.get("name"), fields.get("phone"));
    if (!details) {
      setDetailError("Enter your full name and a valid 10-digit Indian mobile number.");
      return;
    }
    setDetailError("");
    if (!await persistAttendee(details)) return;
    setAttendee(details);
    setEditingDetails(false);
    saveProgress({ attendee: details, coupon: quote?.coupon?.name });
  }

  async function updateCoupon(code: string) {
    setCouponError(undefined);
    setPaymentError("");
    setCouponBusy(true);
    try {
      const response = await fetch("/api/checkout-quote", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ eventId, tickets: selection, coupon: code }),
      });
      const data = await response.json();
      if (!response.ok) {
        setCouponError({ text: data.error, retryCode: response.status >= 500 || response.status === 429 ? code : undefined });
        return;
      }
      setQuote(data);
      setCoupon("");
      saveProgress({ attendee: attendee ?? undefined, coupon: data.coupon?.name });
    } catch {
      setCouponError({ retryCode: code });
    } finally {
      setCouponBusy(false);
    }
  }

  async function confirm(confirmation: Confirmation) {
    if (confirming.current) return;
    confirming.current = true;
    setStage("confirming");
    setPaymentError("");
    setPending(confirmation);
    try {
      try { sessionStorage.setItem(pendingKey, JSON.stringify(confirmation)); } catch { /* The current page still holds the proof. */ }
      const response = await fetch("/api/confirm-booking", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(confirmation),
      });
      const data = await response.json();
      if (!response.ok || !data.bookings?.[0]?.id) {
        if (!confirmation.razorpayData && (response.status === 400 || response.status === 409)) {
          setPending(null);
          sessionStorage.removeItem(pendingKey);
        }
        throw new Error(data.error || "We couldn’t confirm your booking.");
      }
      try {
        sessionStorage.removeItem(pendingKey);
        sessionStorage.removeItem(`checkout_confirmation:${eventId}`);
        sessionStorage.removeItem("checkout_tickets");
        sessionStorage.removeItem("checkout_attempt");
      } catch { /* A confirmed booking can still be opened. */ }
      router.replace(`/bookings/${data.bookings[0].id}`);
    } catch (error) {
      setPaymentError(error instanceof Error ? error.message : "We couldn’t confirm your booking.");
      setStage("idle");
    } finally {
      confirming.current = false;
    }
  }

  async function pay() {
    if (!email || !quote || !attendee || stage !== "idle" || couponBusy || profileRequest.current || starting.current) return;
    setPaymentError("");
    starting.current = true;
    setStage("starting");
    try {
      const response = await fetch("/api/create-order", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...attendee, eventId, tickets: selection, coupon: quote.coupon?.name, expectedTotal: quote.totals.total, attempt, acceptedEventTerms }),
      });
      const data = await response.json();
      if (!response.ok) {
        if (data.quote) setQuote(data.quote);
        if (data.expired) {
          const nextAttempt = crypto.randomUUID();
          sessionStorage.setItem("checkout_attempt", nextAttempt);
          setAttempt(nextAttempt);
          setPaymentStarted(false);
          saveProgress({ attendee, coupon: quote.coupon?.name }, true, nextAttempt);
        }
        throw new Error(data.error || "We couldn’t start payment.");
      }
      if (data.bookingId) {
        router.replace(`/bookings/${data.bookingId}`);
        return;
      }
      if (data.free) {
        await confirm({ confirmation: data.confirmation });
        return;
      }
      if (!data.keyId || !data.order_id) throw new Error("Online payment is currently unavailable.");
      setPaymentStarted(true);
      const GatewayCheckout = await checkoutGateway();
      const gateway = new GatewayCheckout({
        key: data.keyId, amount: Math.round(data.amount * 100), currency: "INR", name: "AFTR.HYD",
        description: quote.event.name, order_id: data.order_id, timeout: data.timeout,
        prefill: { name: attendee.name, email, contact: attendee.phone }, theme: { color: "#151710" },
        handler: proof => { void confirm({ confirmation: data.confirmation, razorpayData: proof }); },
        modal: { ondismiss: () => setStage(current => current === "gateway" ? "idle" : current) },
      });
      setStage("gateway");
      gateway.open();
    } catch (error) {
      setPaymentError(error instanceof Error ? error.message : "We couldn’t start payment.");
      setStage("idle");
    } finally {
      starting.current = false;
    }
  }

  const detailsReady = editingDetails ? null : attendee;
  const step = !email ? 0 : detailsReady || pending ? 2 : 1;
  const stepMotion = useStepMotion(step);
  const paymentLabel = pending ? "Retry confirmation" : quote?.totals.total ? `Pay ${currency(quote.totals.total)}` : "Confirm booking";
  const paymentProgress = stage === "confirming" ? "Confirming booking…" : stage === "gateway" ? "Payment window open" : "Starting checkout…";
  const busy = stage !== "idle";
  return <main className="af-checkout-page">
    <div className="af-checkout-intro">
      <div className="af-wrap af-workflow-heading" data-af-scroll-workflow="">
        <BackLink href={eventHref}>Back to event</BackLink>
        <h1>Checkout</h1>
        <ol className="af-checkout-steps" aria-label="Checkout progress">
          {["Email", "Details", "Payment"].map((label, index) => <li key={label} aria-current={index === step ? "step" : undefined} data-done={index < step}>
            <span>{index < step ? <Check size={14} aria-hidden="true" /> : index + 1}</span>{label}
          </li>)}
        </ol>
      </div>
    </div>
    <div className="af-wrap af-checkout-body">
      {emptySelection && !pending && (resume ?
        <EmptyState title="This booking is no longer in your cart" text="Check My Passes for a confirmed ticket or another saved booking." href="/passes" label="Open My Passes" /> :
        <EmptyState title="Choose tickets to continue" text="Go back to the event and pick the tickets you’d like to book." href={eventHref} label="Choose tickets" />)}
      {loadError && !pending && (loadError.retryable ?
        <LoadError title="Your tickets couldn’t load" text="Try again to reload the current prices and availability."
          onRetry={() => { setLoadError(undefined); setRetry(count => count + 1); }} /> :
        <EmptyState title="These tickets are unavailable" text={loadError.text} href={resume ? cartLinks : eventHref} label={resume ? "Back to cart" : "Back to event"} back />)}
      {!quote && !loadError && !pending && !emptySelection && <CheckoutSkeleton embedded />}
      {(quote || pending) && <div className="af-checkout-grid af-stream-content">
        <div ref={stepMotion} className="af-checkout-details">
          {!email ? <div data-af-step-panel=""><CustomerSignIn checkout next={`${eventHref}/checkout${resume ? "?resume=1" : ""}`} /></div> : <>
            <section className="af-panel af-checkout-identity" aria-label="Verified email">
              <span className="af-icon-block af-lime"><Check size={19} aria-hidden="true" /></span>
              <div><h2>Email verified</h2><p>{email}</p></div>
              {!pending && !busy && <form action={changeCheckoutEmail.bind(null, eventId)}>
                <button type="submit" className="af-checkout-text-button" aria-label="Use a different email">Change</button>
              </form>}
            </section>
            {!pending && (detailsReady ? <section className="af-panel af-checkout-identity" aria-label="Attendee details">
              <span className="af-icon-block af-lime"><UserRound size={19} aria-hidden="true" /></span>
              <div><h2>Attendee details</h2><p>{detailsReady.name} · {detailsReady.phone}</p></div>
              {!paymentStarted && <button type="button" className="af-checkout-text-button" disabled={busy || profileSaving} onClick={() => {
                setEditingDetails(true);
                setPaymentError("");
              }}>Edit</button>}
            </section> : <section className="af-panel af-checkout-card" aria-labelledby="checkout-attendee" data-af-step-panel="">
              <span className="af-icon-block af-lime"><UserRound size={19} aria-hidden="true" /></span>
              <h2 id="checkout-attendee" tabIndex={-1}>Attendee details</h2>
              <p>We’ll save your name and mobile number to your account for future bookings.</p>
              {profileUnavailable && <LoadError compact title="Saved attendee details couldn’t load" text="You can still enter your details below." />}
              <form className="af-form" onSubmit={saveAttendee}>
                <label>Full name<input name="name" autoComplete="name" defaultValue={attendee?.name ?? name} required minLength={2} maxLength={200} placeholder="Your full name" /></label>
                <label>Mobile number<input type="tel" name="phone" inputMode="tel" autoComplete="tel" defaultValue={attendee?.phone ?? phone} required maxLength={32} placeholder="+91 98765 43210" /></label>
                {detailError && <p className="af-feedback is-error" role="alert">{detailError}</p>}
                <ProgressButton pending={profileSaving} busyLabel="Saving details…">Continue to payment <ArrowRight size={16} aria-hidden="true" /></ProgressButton>
              </form>
            </section>)}
            {!!profileSaveError && detailsReady && !pending && <div className="af-panel af-stack">
              <p className="af-feedback is-error" role="alert">{profileSaveError}</p>
              <ProgressButton type="button" className="af-button af-outline af-button-small" pending={profileSaving} busyLabel="Saving…" disabled={busy}
                onClick={() => void persistAttendee(detailsReady)}>Retry saving to profile</ProgressButton>
            </div>}
            {(pending || (detailsReady && quote)) && <section className="af-panel af-checkout-card" aria-labelledby="checkout-pay" data-af-step-panel="">
              <span className="af-icon-block af-lime"><CreditCard size={19} aria-hidden="true" /></span>
              <h2 id="checkout-pay" tabIndex={-1}>{pending ? "Confirm your booking" : "Payment"}</h2>
              {!pending && quote && (quote.coupon ?
                <div className="af-checkout-applied" role="status"><Tag size={17} aria-hidden="true" /><span><strong>{quote.coupon.name}</strong> applied</span>
                  {!paymentStarted && <button type="button" className="af-checkout-text-button" disabled={busy || couponBusy} onClick={() => void updateCoupon("")}>Remove</button>}
                </div> : !paymentStarted &&
                <form className="af-form af-checkout-coupon" onSubmit={event => { event.preventDefault(); void updateCoupon(coupon.trim()); }}>
                  <label>Coupon code<input name="coupon" value={coupon} onChange={event => setCoupon(event.target.value)} maxLength={150} autoComplete="off" spellCheck={false} placeholder="Enter code" /></label>
                  <ProgressButton className="af-button af-outline" pending={couponBusy} busyLabel="Applying…" disabled={busy || !coupon.trim()}>Apply</ProgressButton>
                </form>)}
              {couponError && !pending && (couponError.retryCode !== undefined ?
                <LoadError compact title="The coupon couldn’t be checked" onRetry={() => updateCoupon(couponError.retryCode ?? "")} /> :
                <p className="af-feedback is-error" role="alert">{couponError.text || "We couldn’t apply this coupon."}</p>)}
              {paymentError && <p className="af-feedback is-error" role="alert">{paymentError}</p>}
              {pending?.razorpayData && paymentError && <p className="af-checkout-note">Payment reference {pending.razorpayData.razorpay_payment_id}</p>}
              {!pending && !!quote?.event.terms?.length && <details className="af-checkout-note">
                <summary>Review this event’s booking terms</summary>
                <ul>{quote.event.terms.map((term, index) => <li key={index}>{term}</li>)}</ul>
              </details>}
              {!pending && quote?.event.termsVersion && <label className="af-checkout-note">
                <input type="checkbox" checked={acceptedEventTerms === quote.event.termsVersion} disabled={busy}
                  onChange={event => setAcceptedEventTerms(event.target.checked ? quote.event.termsVersion : undefined)} /> I accept this event’s booking terms.
              </label>}
              {!pending && !!quote?.totals.total && <p className="af-checkout-note">Paying opens Razorpay and shares your name, email and phone to complete payment.</p>}
              {!pending && <p className="af-checkout-note"><span>Review the <Link href="/terms" target="_blank" rel="noreferrer">terms</Link> and <Link href="/cancellation-policy" target="_blank" rel="noreferrer">cancellation policy</Link> before booking.</span></p>}
              {!pending && <a href="#checkout-summary" className="af-checkout-breakdown">View price breakdown</a>}
              <ProgressButton type="button" className="af-button af-black af-checkout-pay" pending={busy} busyLabel={paymentProgress}
                disabled={couponBusy || profileSaving || Boolean(!pending && quote?.event.termsVersion && acceptedEventTerms !== quote.event.termsVersion)} onClick={() => pending ? void confirm(pending) : void pay()}>
                {pending || !quote?.totals.total ? <Ticket size={18} aria-hidden="true" /> : <LockKeyhole size={16} aria-hidden="true" />}
                {paymentLabel}
              </ProgressButton>
            </section>}
            {!pending && quote && <div className="af-actions">
              <ProgressButton type="button" className="af-button af-outline af-button-small" pending={saving} busyLabel="Saving…" disabled={busy || couponBusy || profileSaving}
                onClick={() => saveProgress({ attendee: attendee ?? undefined, coupon: quote.coupon?.name }, false)}>Save and finish later</ProgressButton>
              {saveError && <p className="af-feedback is-error" role="alert">{saveError}</p>}
            </div>}
          </>}
        </div>
        {quote && <OrderSummary quote={quote} />}
      </div>}
    </div>
  </main>;
}
