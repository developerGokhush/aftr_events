import { revalidatePath } from "../common/http/request-context";
import type { FormResult } from "@/shared/aftr-forms";
import { requireAdmin } from "../auth/organizer-session.service";
import { aftrDb } from "../database/database";
import { textField, uuidPattern } from "@/shared/aftr-model";
import { couponCodePattern, normalizeCouponCode, validCouponValue } from "@/shared/checkout-values";

export async function saveEventCoupon(eventId: string, couponId: string | null, form: FormData): Promise<FormResult> {
  await requireAdmin();
  if (!uuidPattern.test(eventId) || (couponId !== null && !uuidPattern.test(couponId))) {
    return { error: "Choose a valid event and coupon." };
  }

  const rawName = textField(form, "name", 150);
  const name = normalizeCouponCode(rawName);
  const offerType = textField(form, "offer_type");
  const rawValue = textField(form, "off_value", 30);
  const value = Number(rawValue);
  if (!/^\d+(?:\.\d{1,2})?$/.test(rawValue) || !validCouponValue(offerType, value)) {
    return { error: offerType === "percent" ? "Enter a percentage above 0 and up to 100." : "Enter a rupee amount greater than zero." };
  }

  try {
    const db = aftrDb();
    let savedName = name;
    if (!couponCodePattern.test(name)) {
      const existing = couponId && (await db.from("coupons").select("name").eq("event_id", eventId).eq("id", couponId).maybeSingle()).data;
      if (!existing || existing.name !== rawName) return { error: "Use up to 40 letters, numbers, hyphens or underscores, starting with a letter or number." };
      savedName = existing.name;
    }
    const fields = { name: savedName, offer_type: offerType, off_value: value, is_active: form.has("is_active") };
    const result = await (couponId
      ? db.from("coupons").update(fields).eq("event_id", eventId).eq("id", couponId)
      : db.from("coupons").insert({ ...fields, event_id: eventId })).select("id").maybeSingle();
    if (result.error?.code === "23505") return { error: "This event already has a coupon with that code." };
    if (result.error) throw result.error;
    if (!result.data) return { error: "This coupon is no longer available on this event." };
  } catch (error) {
    console.error("AFTR coupon save:", error);
    return { error: "We couldn’t save this coupon. Try again." };
  }

  revalidatePath(`/admin/events/${eventId}`);
  return { message: couponId ? "Coupon updated." : "Coupon created." };
}
