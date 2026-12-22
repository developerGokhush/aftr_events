"use server";

import { backendAction } from "@/utils/api";
import { enquirySources, textField, type EnquirySource } from "@/shared/aftr-model";
import type { FormResult } from "@/shared/aftr-forms";
import { getContent } from "@/utils/public-content";
export type { FormResult } from "@/shared/aftr-forms";

export async function submitEnquiry(source: EnquirySource, _: FormResult, form: FormData) {
  if (!enquirySources.includes(source)) return { error: "Reload the form and try again." };
  form.set("source", source);
  return backendAction("submit-enquiry", form);
}

export async function submitCafeEnquiry(_: FormResult, form: FormData) {
  const cafe = textField(form, "cafeName", 120);
  const neighborhood = textField(form, "neighborhood", 120);
  const message = textField(form, "message", 2400);
  if (!cafe || !neighborhood || !message) return { error: "Enter your café name, neighborhood, and a short message." };

  form.set("kind", "Café partnership");
  form.set("source", "cafe");
  form.set("message", `Café: ${cafe}\nNeighborhood: ${neighborhood}\n\n${message}`);
  return backendAction("submit-enquiry", form);
}

export async function submitMarketingBrief(_: FormResult, form: FormData): Promise<FormResult> {
  const brand = textField(form, "brand", 120);
  const message = textField(form, "message", 2100);
  const phone = textField(form, "phone", 32);
  const budget = textField(form, "budget", 120);
  const slug = textField(form, "package", 160);
  if (!brand || !message) return { error: "Enter your brand name and a short project brief." };
  if (phone && !/^\+?\d{7,15}$/.test(phone.replace(/[\s().-]/g, ""))) return { error: "Enter a valid phone number or leave it blank." };

  let plan = "";
  if (slug) {
    const { items, unavailable } = await getContent(["package"]);
    if (unavailable) return { error: "Growth plans couldn’t be checked. Try again or choose Help me choose." };
    plan = items.find(item => item.slug === slug)?.title ?? "";
    if (!plan) return { error: "That growth plan is no longer available. Choose another plan or select Help me choose." };
  }
  const fields = [`Brand: ${brand}`, phone && `Phone: ${phone}`, plan && `Growth plan: ${plan}`, budget && `Estimated budget: ${budget}`];
  form.set("kind", "Marketing project");
  form.set("message", `${fields.filter(Boolean).join("\n")}\n\n${message}`);
  return submitEnquiry("marketing", {}, form);
}

export async function claimOffer(_: FormResult, form: FormData) {
  return backendAction("claim-offer", form);
}

export async function saveOfferPass(_: FormResult, form: FormData) {
  return backendAction("save-offer", form);
}
