"use client";

import { useActionState } from "react";
import { ChevronDown, Plus, Tag } from "lucide-react";
import { saveEventCoupon } from "@/app/admin/coupon-actions";
import { Feedback } from "@/components/aftr/forms";
import { EmptyState } from "@/components/aftr/states";
import { money } from "@/lib/aftr-model";
import type { CheckoutCoupon } from "@/lib/checkout-values";

export type EventCoupon = CheckoutCoupon & { id: string; is_active: boolean };

function CouponForm({ eventId, coupon }: { eventId: string; coupon?: EventCoupon }) {
  const [result, action, pending] = useActionState(saveEventCoupon.bind(null, eventId, coupon?.id ?? null), {});
  return <form className="af-form af-admin-coupon-form" action={action}>
    <div className="af-form-row af-admin-coupon-fields">
      <label>Coupon code<input name="name" defaultValue={coupon?.name} maxLength={Math.max(40, coupon?.name.length ?? 0)} required placeholder="AFTR20" spellCheck={false} /></label>
      <label>Discount type<select name="offer_type" defaultValue={coupon?.offer_type ?? "percent"}>
        <option value="percent">Percentage (%)</option><option value="amount">Fixed amount (₹)</option>
      </select></label>
      <label>Discount value<input name="off_value" type="number" step="0.01" min="0.01" defaultValue={coupon?.off_value} required placeholder="20" /></label>
    </div>
    <div className="af-admin-coupon-actions">
      <label className="af-check"><input type="checkbox" name="is_active" defaultChecked={coupon?.is_active ?? true} /> Active at checkout</label>
      <button type="submit" className="af-button af-black" disabled={pending}>
        {!coupon && <Plus size={16} aria-hidden="true" />}{pending ? "Saving…" : coupon ? "Save coupon" : "Create coupon"}
      </button>
    </div>
    <Feedback result={result} />
  </form>;
}

export function EventCoupons({ eventId, coupons }: { eventId: string; coupons: EventCoupon[] }) {
  return <section className="af-panel af-admin-coupons" id="event-coupons" aria-labelledby="event-coupons-title">
    <div className="af-settings-heading">
      <span className="af-icon-block af-lime"><Tag size={19} aria-hidden="true" /></span>
      <div><h2 id="event-coupons-title">Event coupons</h2><p>Offer a percentage or fixed discount on this event’s ticket subtotal.</p></div>
    </div>
    <CouponForm eventId={eventId} />
    {coupons.length > 0 ? <div className="af-admin-coupon-list">
      {coupons.map(coupon => <details key={coupon.id}>
        <summary>
          <strong>{coupon.name}</strong>
          <span>{coupon.offer_type === "percent" ? `${coupon.off_value}% off` : `${money(Number(coupon.off_value))} off`}</span>
          <span className="af-status-pill" data-muted={!coupon.is_active}>{coupon.is_active ? "Active" : "Inactive"}</span>
          <ChevronDown size={17} aria-hidden="true" />
        </summary>
        <CouponForm key={`${coupon.name}:${coupon.offer_type}:${coupon.off_value}:${coupon.is_active}`} eventId={eventId} coupon={coupon} />
      </details>)}
    </div> : <EmptyState compact title="No coupons yet" />}
  </section>;
}
