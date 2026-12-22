"use server";

import { backendAction } from "@/utils/api";
import type { FormResult } from "@/shared/aftr-forms";
import { redirect } from "next/navigation";
import { setBrowseArea } from "@/app/location-actions";
import { customerLoginPath } from "@/shared/customer-paths";
import { getVerifiedCustomer } from "@/utils/auth/customer-session";

export async function saveProfile(_: FormResult, form: FormData) {
  return backendAction("save-profile", form);
}

export async function signOutEverywhere() {
  return backendAction("customer-sign-out-everywhere");
}

export async function unsubscribeNewsletter() {
  return backendAction("unsubscribe-newsletter");
}

export async function saveAccountLocation(_: FormResult, form: FormData): Promise<FormResult> {
  if (!await getVerifiedCustomer()) redirect(customerLoginPath("/account"));
  return setBrowseArea(form.get("area"));
}
