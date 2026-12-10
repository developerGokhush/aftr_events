"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, CalendarDays, Check, CreditCard, LockKeyhole, MapPin, Tag, Ticket, UserRound } from "lucide-react";
import { changeCheckoutEmail } from "@/app/events/[eventId]/checkout/actions";
import { CustomerSignIn } from "@/components/aftr/customer-sign-in";
import { CheckoutSkeleton } from "@/components/aftr/skeleton";
import { EmptyState, LoadError } from "@/components/aftr/states";
import { money } from "@/lib/aftr-model";
import type { CheckoutQuote } from "@/lib/checkout-quote";
import { checkoutAttendee } from "@/lib/checkout-values";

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
  prefill: { name: string; email: string; contact: string };
  theme: { color: string };
  handler: (proof: Proof) => void;
  modal: { ondismiss: () => void };
}) => { open: () => void };

const currency = (paise: number) => money(paise / 100);

function OrderSummary({ quote }: { quote: CheckoutQuote }) {
  const { event, tickets, coupon, totals } = quote;
  return <aside className="af-panel af-checkout-summary" id="checkout-summary" aria-label="Order summary">
    <h2>Order summary</h2>
    <div className="af-workflow-event af-checkout-event">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={event.image} alt="" width={76} height={82} />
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

export default function CheckoutForm({ eventId, email, name, phone, profileUnavailable }: {
  eventId: string; email?: string; name: string; phone: string; profileUnavailable: boolean;
}) {
  const router = useRouter();
  const eventHref = `/events/${eventId}`;
  const pendingKey = `checkout_confirmation:${eventId}`;
  const [selection, setSelection] = useState<Selection>([]);
  const [attempt, setAttempt] = useState("");
  const [quote, setQuote] = useState<CheckoutQuote | null>(null);
  const [loadError, setLoadError] = useState<{ retryable: boolean; text?: string }>();
  const [emptySelection, setEmptySelection] = useState(false);
  const [retry, setRetry] = useState(0);
  const [attendee, setAttendee] = useState<ReturnType<typeof checkoutAttendee>>(null);
  const [editingDetails, setEditingDetails] = useState(false);
  const [detailError, setDetailError] = useState("");
  const [coupon, setCoupon] = useState("");
  const [couponError, setCouponError] = useState<{ text?: string; retryCode?: string }>();
  const [couponBusy, setCouponBusy] = useState(false);
  const [paymentError, setPaymentError] = useState("");
  const [pending, setPending] = useState<Confirmation | null>(null);
  const [stage, setStage] = useState<"idle" | "starting" | "gateway" | "confirming">("idle");

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const saved = sessionStorage.getItem(pendingKey);
        if (email && saved) setPending(JSON.parse(saved));
        const stored = JSON.parse(sessionStorage.getItem("checkout_tickets") || "[]");
        if (!Array.isArray(stored) || !stored.length || stored.some(ticket => ticket?.event_id !== eventId)) {
          if (!email || !saved) setEmptySelection(true);
          return;
        }
        const tickets = stored.map(({ id, quantity }) => ({ id, quantity }));
        const reference = sessionStorage.getItem("checkout_attempt") || crypto.randomUUID();
        sessionStorage.setItem("checkout_attempt", reference);
        setAttempt(reference);
        setSelection(tickets);
        const response = await fetch("/api/checkout-quote", {
          method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ eventId, tickets }), signal: controller.signal,
        });
        const data = await response.json();
        if (!response.ok) {
          if (!controller.signal.aborted) setLoadError({ retryable: response.status >= 500 || response.status === 429, text: data.error });
          return;
        }
        setQuote(data);
      } catch {
        if (!controller.signal.aborted) setLoadError({ retryable: true });
      }
    }
    void load();
    return () => controller.abort();
  }, [email, eventId, pendingKey, retry]);

  function saveAttendee(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const details = checkoutAttendee(fields.get("name"), fields.get("phone"));
    if (!details) {
      setDetailError("Enter your full name and a valid 10-digit Indian mobile number.");
      return;
    }
    setDetailError("");
    setAttendee(details);
    setEditingDetails(false);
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
    } catch {
      setCouponError({ retryCode: code });
    } finally {
      setCouponBusy(false);
    }
  }

  async function confirm(confirmation: Confirmation) {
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
        if (!confirmation.razorpayData && response.status === 400) {
          setPending(null);
          sessionStorage.removeItem(pendingKey);
        }
        throw new Error(data.error || "We couldn’t confirm your booking.");
      }
      sessionStorage.removeItem(pendingKey);
      sessionStorage.removeItem("checkout_tickets");
      sessionStorage.removeItem("checkout_attempt");
      router.replace(`/bookings/${data.bookings[0].id}`);
    } catch (error) {
      setPaymentError(error instanceof Error ? error.message : "We couldn’t confirm your booking.");
      setStage("idle");
    }
  }

  async function pay() {
    if (!email || !quote || !attendee || stage !== "idle" || couponBusy) return;
    setPaymentError("");
    const GatewayCheckout = (window as Window & { Razorpay?: Gateway }).Razorpay;
    const key = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
    if (quote.totals.total && (!GatewayCheckout || !key)) {
      setPaymentError("The payment window isn’t ready. Try again in a moment.");
      return;
    }
    setStage("starting");
    try {
      const response = await fetch("/api/create-order", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...attendee, eventId, tickets: selection, coupon: quote.coupon?.name, expectedTotal: quote.totals.total, attempt }),
      });
      const data = await response.json();
      if (!response.ok) {
        if (data.quote) setQuote(data.quote);
        throw new Error(data.error || "We couldn’t start payment.");
      }
      if (data.free) {
        await confirm({ confirmation: data.confirmation });
        return;
      }
      if (!GatewayCheckout || !key) throw new Error("The payment window isn’t ready.");
      const gateway = new GatewayCheckout({
        key, amount: Math.round(data.amount * 100), currency: "INR", name: "AFTR.HYD",
        description: quote.event.name, order_id: data.order_id,
        prefill: { name: attendee.name, email, contact: attendee.phone }, theme: { color: "#151710" },
        handler: proof => { void confirm({ confirmation: data.confirmation, razorpayData: proof }); },
        modal: { ondismiss: () => setStage(current => current === "gateway" ? "idle" : current) },
      });
      setStage("gateway");
      gateway.open();
    } catch (error) {
      setPaymentError(error instanceof Error ? error.message : "We couldn’t start payment.");
      setStage("idle");
    }
  }

  const detailsReady = editingDetails ? null : attendee;
  const step = !email ? 0 : detailsReady || pending ? 2 : 1;
  const busy = stage !== "idle";
  return <main className="af-checkout-page">
    <div className="af-checkout-intro">
      <div className="af-wrap af-workflow-heading">
        <Link href={eventHref} className="af-back"><ArrowLeft size={16} aria-hidden="true" /> Back to event</Link>
        <h1>Checkout</h1>
        <ol className="af-checkout-steps" aria-label="Checkout progress">
          {["Email", "Details", "Payment"].map((label, index) => <li key={label} aria-current={index === step ? "step" : undefined} data-done={index < step}>
            <span>{index < step ? <Check size={14} aria-hidden="true" /> : index + 1}</span>{label}
          </li>)}
        </ol>
      </div>
    </div>
    <div className="af-wrap af-checkout-body">
      {emptySelection && !pending && <EmptyState title="Choose tickets to continue" text="Go back to the event and pick the tickets you’d like to book." href={eventHref} label="Choose tickets" />}
      {loadError && !pending && (loadError.retryable ?
        <LoadError title="Your tickets couldn’t load" text="Try again to reload the current prices and availability."
          onRetry={() => { setLoadError(undefined); setRetry(count => count + 1); }} /> :
        <EmptyState title="These tickets are unavailable" text={loadError.text} href={eventHref} label="Back to event" />)}
      {!quote && !loadError && !pending && !emptySelection && <CheckoutSkeleton embedded />}
      {(quote || pending) && <div className="af-checkout-grid">
        <div className="af-checkout-details">
          {!email ? <CustomerSignIn checkout next={`${eventHref}/checkout`} /> : <>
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
              <button type="button" className="af-checkout-text-button" disabled={busy} onClick={() => {
                setEditingDetails(true);
                setPaymentError("");
              }}>Edit</button>
            </section> : <section className="af-panel af-checkout-card" aria-labelledby="checkout-attendee">
              <span className="af-icon-block af-lime"><UserRound size={19} aria-hidden="true" /></span>
              <h2 id="checkout-attendee">Attendee details</h2>
              {profileUnavailable && <LoadError compact title="Saved attendee details couldn’t load" text="You can still enter your details below." />}
              <form className="af-form" onSubmit={saveAttendee}>
                <label>Full name<input name="name" autoComplete="name" defaultValue={attendee?.name ?? name} required minLength={2} maxLength={200} placeholder="Your full name" /></label>
                <label>Mobile number<input type="tel" name="phone" inputMode="tel" autoComplete="tel" defaultValue={attendee?.phone ?? phone} required maxLength={32} placeholder="+91 98765 43210" /></label>
                {detailError && <p className="af-feedback is-error" role="alert">{detailError}</p>}
                <button className="af-button af-black" type="submit">Continue to payment <ArrowRight size={16} aria-hidden="true" /></button>
              </form>
            </section>)}
            {(pending || (detailsReady && quote)) && <section className="af-panel af-checkout-card" aria-labelledby="checkout-pay">
              <span className="af-icon-block af-lime"><CreditCard size={19} aria-hidden="true" /></span>
              <h2 id="checkout-pay">{pending ? "Confirm your booking" : "Payment"}</h2>
              {!pending && quote && (quote.coupon ?
                <div className="af-checkout-applied" role="status"><Tag size={17} aria-hidden="true" /><span><strong>{quote.coupon.name}</strong> applied</span>
                  <button type="button" className="af-checkout-text-button" disabled={busy || couponBusy} onClick={() => void updateCoupon("")}>Remove</button>
                </div> :
                <form className="af-form af-checkout-coupon" onSubmit={event => { event.preventDefault(); void updateCoupon(coupon.trim()); }}>
                  <label>Coupon code<input value={coupon} onChange={event => setCoupon(event.target.value)} maxLength={150} autoComplete="off" spellCheck={false} placeholder="Enter code" /></label>
                  <button className="af-button af-outline" type="submit" disabled={busy || couponBusy || !coupon.trim()}>{couponBusy ? "Applying…" : "Apply"}</button>
                </form>)}
              {couponError && !pending && (couponError.retryCode !== undefined ?
                <LoadError compact title="The coupon couldn’t be checked" onRetry={() => updateCoupon(couponError.retryCode ?? "")} /> :
                <p className="af-feedback is-error" role="alert">{couponError.text || "We couldn’t apply this coupon."}</p>)}
              {paymentError && <p className="af-feedback is-error" role="alert">{paymentError}</p>}
              <button type="button" className="af-button af-black af-checkout-pay" disabled={busy || couponBusy} onClick={() => pending ? void confirm(pending) : void pay()}>
                {pending || !quote?.totals.total ? <Ticket size={18} aria-hidden="true" /> : <LockKeyhole size={16} aria-hidden="true" />}
                {stage === "confirming" ? "Confirming booking…" : stage === "starting" ? "Starting checkout…" : stage === "gateway" ? "Payment window open" : pending ? "Retry confirmation" : quote?.totals.total ? `Pay ${currency(quote.totals.total)}` : "Confirm booking"}
              </button>
              {!pending && <>
                <a href="#checkout-summary" className="af-checkout-breakdown">View price breakdown</a>
                <p className="af-checkout-note"><span>By continuing, you agree to our <Link href="/terms" target="_blank">terms</Link> and <Link href="/cancellation-policy" target="_blank">cancellation policy</Link>.</span></p>
              </>}
            </section>}
          </>}
        </div>
        {quote && <OrderSummary quote={quote} />}
      </div>}
    </div>
  </main>;
}
