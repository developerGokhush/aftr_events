"use server";

import { backendAction } from "@/utils/api";
import type { CustomerSignInResult } from "@/shared/aftr-forms";
export type { CustomerSignInResult } from "@/shared/aftr-forms";

export async function signInCustomer(previous: CustomerSignInResult, form: FormData) {
  return backendAction("customer-sign-in", form, [], previous);
}

export async function signOutCustomer() {
  await backendAction("customer-sign-out");
}
