"use server";

import { backendAction } from "@/utils/api";
import { textField } from "@/shared/aftr-model";
import type { FormResult } from "@/shared/aftr-forms";

export async function signIn(_: FormResult, form: FormData) {
  return backendAction("organizer-sign-in", form);
}

export async function signOut() {
  await backendAction("organizer-sign-out");
}

export async function saveEvent(_: FormResult, form: FormData) {
  return backendAction("save-event", form);
}

export async function manageEventListing(_: FormResult, form: FormData) {
  return backendAction("manage-event-listing", form);
}

export async function manageContentListing(_: FormResult, form: FormData) {
  return backendAction("manage-content-listing", form);
}

export async function saveSite(_: FormResult, form: FormData) {
  return backendAction("save-site", form);
}

export async function saveContent(_: FormResult, form: FormData) {
  if (form.get("kind") === "case" && form.has("campaignResult")) {
    const result = textField(form, "campaignResult", 120).replace(/[\r\n]+/g, " ");
    const notes = textField(form, "details", 5800);
    form.set("details", result ? `Result: ${result}\n${notes}` : notes);
  }
  return backendAction("save-content", form);
}

export async function reorderContent(form: FormData) {
  return backendAction("reorder-content", form);
}

export async function updateEnquiry(_: FormResult, form: FormData) {
  return backendAction("update-enquiry", form);
}

export async function redeemOffer(_: FormResult, form: FormData) {
  return backendAction("redeem-offer", form);
}
