"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { FormResult } from "@/app/aftr-actions";
import { setBrowseArea } from "@/app/location-actions";
import { aftrDb } from "@/lib/aftr-db";
import { browseArea } from "@/lib/aftr-location";
import { getVerifiedCustomer, revokeAllCustomerSessions } from "@/lib/customer-auth";
import { customerLoginPath } from "@/lib/customer-paths";

export async function saveProfile(_: FormResult, form: FormData): Promise<FormResult> {
  const customer = await getVerifiedCustomer();
  if (!customer) redirect(customerLoginPath("/account"));
  const rawName = form.get("name");
  const rawPhone = form.get("phone");
  if (typeof rawName !== "string" || typeof rawPhone !== "string") return { error: "Enter your profile details." };
  const name = rawName.trim();
  const phone = rawPhone.trim().replace(/[\s().-]/g, "");
  if (name.length > 80 || /\p{Cc}/u.test(name)) return { error: "Enter a name of up to 80 characters." };
  if (rawPhone.length > 32 || (rawPhone.trim() && !/^\+?\d{7,15}$/.test(phone))) {
    return { error: "Enter a valid phone number, or leave the field blank." };
  }
  const { data, error } = await aftrDb().from("aftr_customers")
    .update({ display_name: name || null, contact_phone: phone || null }).eq("id", customer.id).select("id").maybeSingle();
  if (error || !data) return { error: "We couldn’t save your profile. Try again." };
  revalidatePath("/account");
  return { message: "Profile saved." };
}

export async function saveAccountLocation(_: FormResult, form: FormData): Promise<FormResult> {
  if (!await getVerifiedCustomer()) redirect(customerLoginPath("/account"));
  const value = form.get("area");
  if (typeof value !== "string" || (value !== "" && !browseArea(value))) return { error: "Choose a listed neighborhood." };
  await setBrowseArea(value);
  return { message: "Location saved for this browser." };
}

export async function signOutEverywhere(): Promise<FormResult> {
  if (!await revokeAllCustomerSessions()) return { error: "We couldn’t sign out all devices. Try again." };
  redirect("/");
}
