"use server";

import { redirect } from "next/navigation";
import { aftrDb } from "@/lib/aftr-db";
import { getVerifiedCustomer } from "@/lib/customer-auth";
import { customerLoginPath } from "@/lib/customer-paths";
import { enquiryKinds, textField, uuidPattern } from "@/lib/aftr-model";

export type FormResult = { message?: string; error?: string };

export async function submitEnquiry(_: FormResult, form: FormData): Promise<FormResult> {
  if (textField(form, "website")) return { message: "Thank you. We received your submission." };
  const kind = enquiryKinds.find(item => item === textField(form, "kind"));
  const name = textField(form, "name", 120);
  const email = textField(form, "email", 254).toLowerCase();
  const message = textField(form, "message", 3000);
  if (!kind || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || (kind !== "Newsletter" && (!name || !message))) {
    return { error: "Enter a valid email and complete the required fields." };
  }
  try {
    const { error } = await aftrDb().from("aftr_enquiries").insert({ kind, name, email, message });
    if (error && !(error.code === "23505" && kind === "Newsletter")) throw error;
  } catch (error) {
    console.error("AFTR enquiry submission:", error);
    return { error: "We couldn’t save your message right now. Please try again shortly." };
  }
  return { message: kind === "Newsletter" ? "You’re on the list for AFTR updates." : "Your message is with the AFTR team." };
}

export async function claimOffer(_: FormResult, form: FormData): Promise<FormResult> {
  const id = textField(form, "offer");
  if (!uuidPattern.test(id)) return { error: "This offer is unavailable." };
  const customer = await getVerifiedCustomer();
  if (!customer) redirect(customerLoginPath("/offers"));
  const { data, error } = await aftrDb().rpc("aftr_claim_account_offer", { target_customer: customer.id, target_offer: id });
  if (error) {
    console.error("AFTR customer offer claim:", error.code);
    return { error: "We couldn’t save this pass right now. Please try again." };
  }
  if (!data) return { error: "This offer is no longer available." };
  redirect(`/offers/${data}`);
}

export async function saveOfferPass(_: FormResult, form: FormData): Promise<FormResult> {
  const id = textField(form, "pass");
  if (!uuidPattern.test(id)) return { error: "This offer pass is unavailable." };
  const customer = await getVerifiedCustomer();
  if (!customer) redirect(customerLoginPath(`/offers/${id}`));
  const { data, error } = await aftrDb().rpc("aftr_save_account_offer", { target_customer: customer.id, target_pass: id });
  if (error) {
    console.error("AFTR save offer pass:", error.code);
    return { error: "We couldn’t save this pass right now. Please try again." };
  }
  if (!data) return { error: "This pass is already linked or you already have a pass for this offer." };
  redirect("/passes?view=offers");
}
