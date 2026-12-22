import { revalidatePath } from "../common/http/request-context";
import { redirect } from "../common/http/request-context";
import type { FormResult } from "@/shared/aftr-forms";
import { aftrDb } from "../database/database";
import { getCustomerSession, getVerifiedCustomer, revokeAllCustomerSessions } from "../auth/customer-session.service";
import { customerLoginPath } from "@/shared/customer-paths";
import { checkoutAttendee } from "@/shared/checkout-values";

export async function saveProfile(form: FormData): Promise<FormResult> {
  const customer = await getVerifiedCustomer();
  if (!customer) redirect(customerLoginPath("/account"));
  const rawName = form.get("name");
  const rawPhone = form.get("phone");
  if (typeof rawName !== "string" || typeof rawPhone !== "string") return { error: "Enter your profile details." };
  const name = rawName.trim();
  const phone = rawPhone.trim().replace(/[\s().-]/g, "");
  if (name.length > 200 || /\p{Cc}/u.test(name)) return { error: "Enter a name of up to 200 characters." };
  if (rawPhone.length > 32 || (rawPhone.trim() && !/^\+?\d{7,15}$/.test(phone))) {
    return { error: "Enter a valid phone number, or leave the field blank." };
  }
  return updateProfile(customer.id, name || null, phone || null);
}

export async function saveCheckoutProfile(form: FormData, expectedCustomerId: string | null | undefined): Promise<FormResult & { sessionChanged?: boolean }> {
  const { customer, unavailable } = await getCustomerSession();
  if (unavailable) return { error: "We couldn’t save your attendee details to your profile." };
  if (!customer || expectedCustomerId !== customer.id) return { error: "Your sign-in changed. Reload checkout to continue.", sessionChanged: true };
  const details = checkoutAttendee(form.get("name"), form.get("phone"));
  if (!details) return { error: "Enter your full name and a valid 10-digit Indian mobile number." };
  return updateProfile(customer.id, details.name, details.phone);
}

async function updateProfile(customerId: string, name: string | null, phone: string | null): Promise<FormResult> {
  const { data, error } = await aftrDb().from("aftr_customers")
    .update({ display_name: name, contact_phone: phone }).eq("id", customerId).select("id").maybeSingle();
  if (error || !data) return { error: "We couldn’t save your profile. Try again." };
  revalidatePath("/account");
  return { message: "Profile saved." };
}

export async function signOutEverywhere(): Promise<FormResult> {
  if (!await revokeAllCustomerSessions()) return { error: "We couldn’t sign out all devices. Try again." };
  redirect("/");
}

export async function unsubscribeNewsletter(): Promise<FormResult> {
  const customer = await getVerifiedCustomer();
  if (!customer) redirect(customerLoginPath("/account"));
  const { error } = await aftrDb().from("aftr_enquiries").update({ newsletter_withdrawn_at: new Date().toISOString() })
    .eq("kind", "Newsletter").eq("email", customer.email).is("newsletter_withdrawn_at", null);
  if (error) return { error: "We couldn’t update your newsletter preference. Try again or contact AFTR." };
  return { message: "AFTR newsletter emails are turned off for this address." };
}
