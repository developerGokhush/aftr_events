export type CheckoutFees = {
  has_gst?: boolean;
  gst_percent?: number | string | null;
  has_platform_fee?: boolean;
  platform_fee?: number | string | null;
  has_payment_charge?: boolean;
  payment_charges?: number | string | null;
};

export type CheckoutCoupon = { name: string; offer_type: "percent" | "amount"; off_value: number };
export const couponCodePattern = /^[A-Z0-9][A-Z0-9_-]{0,39}$/;
export const normalizeCouponCode = (code: string) => code.trim().toUpperCase();

export function validCouponValue(type: unknown, value: number) {
  return (type === "percent" || type === "amount") && Number.isFinite(value) && value > 0 &&
    value <= (type === "percent" ? 100 : 9_999_999);
}

export function checkoutTotals(tickets: { price: number; quantity: number }[], fees: CheckoutFees, coupon: CheckoutCoupon | null) {
  const subtotal = tickets.reduce((sum, ticket) => sum + Math.round(ticket.price * 100) * ticket.quantity, 0);
  const saving = coupon ? Math.round(coupon.offer_type === "percent" ? subtotal * coupon.off_value / 100 : coupon.off_value * 100) : 0;
  const discount = Math.min(subtotal, Math.max(0, saving));
  const discounted = subtotal - discount;
  const gst = fees.has_gst ? Math.round(discounted * Number(fees.gst_percent ?? 0) / 100) : 0;
  const platformFee = fees.has_platform_fee ? Math.round(Number(fees.platform_fee ?? 0) * 100) : 0;
  const paymentFee = fees.has_payment_charge ? Math.round((discounted + gst + platformFee) * Number(fees.payment_charges ?? 0) / 100) : 0;
  return { subtotal, discount, gst, platformFee, paymentFee, total: discounted + gst + platformFee + paymentFee };
}

export function checkoutAttendee(name: unknown, phone: unknown) {
  if (typeof name !== "string" || typeof phone !== "string" || name.length > 200 || phone.length > 32) return null;
  const fullName = name.trim();
  const contact = phone.trim().replace(/[\s().-]/g, "");
  if (fullName.length < 2 || /\p{Cc}/u.test(fullName) || !/^(?:\+91|91)?[6-9]\d{9}$/.test(contact)) return null;
  return { name: fullName, phone: `+91${contact.slice(-10)}` };
}

export type OrderTicket = { id: string; name: string; quantity: number; price: number; ticket_value: number };

export type CartDraft = {
  eventId: string;
  attempt: string;
  tickets: { id: string; quantity: number }[];
  attendee?: { name: string; phone: string };
  coupon?: string;
};

export type CartEntry = CartDraft & {
  name: string;
  date: string | null;
  venue: string | null;
  status: "saved" | "payment_started" | "payment_review";
};

export type CartResult = { items: CartEntry[]; unavailable: boolean };

export type CheckoutQuote = {
  event: { id: string; name: string; date: string | null; time: string | null; venue: string | null; image: string; terms?: string[]; termsVersion?: string };
  tickets: OrderTicket[];
  coupon: CheckoutCoupon | null;
  totals: ReturnType<typeof checkoutTotals>;
};
