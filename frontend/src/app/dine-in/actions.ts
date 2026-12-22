"use server";

import { backendAction } from "@/utils/api";
import type { FormResult } from "@/shared/aftr-forms";

export async function requestDining(_: FormResult, form: FormData) {
  return backendAction("request-dining", form);
}

export async function manageDiningPayment(_: FormResult, form: FormData) {
  return backendAction("manage-dining-payment", form);
}
