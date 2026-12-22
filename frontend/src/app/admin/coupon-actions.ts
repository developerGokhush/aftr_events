"use server";

import { backendAction } from "@/utils/api";
import type { FormResult } from "@/shared/aftr-forms";

export async function saveEventCoupon(eventId: string, couponId: string | null, _: FormResult, form: FormData) {
  return backendAction("save-coupon", form, [eventId, couponId]);
}
