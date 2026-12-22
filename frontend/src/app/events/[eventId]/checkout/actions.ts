"use server";

import { backendAction } from "@/utils/api";

export async function changeCheckoutEmail(eventId: string) {
  await backendAction("change-checkout-email", undefined, [eventId]);
}

export async function saveCheckoutProfile(customerId: string, form: FormData) {
  return backendAction("save-checkout-profile", form, [customerId]);
}
