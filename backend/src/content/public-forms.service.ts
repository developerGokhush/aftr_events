import { redirect } from "../common/http/request-context";
import { aftrDb, postgresPool } from "../database/database";
import { getVerifiedCustomer } from "../auth/customer-session.service";
import { customerLoginPath } from "@/shared/customer-paths";
import { enquiryKinds, enquirySources, textField, uuidPattern } from "@/shared/aftr-model";

import type { FormResult } from "@/shared/aftr-forms";

const newsletterConsentVersion = "aftr-newsletter-v1";

async function subscribeNewsletter(email: string, source: string | undefined, form: FormData): Promise<FormResult> {
  if (form.get("newsletterConsent") !== "yes") return { error: "Choose whether you want to receive AFTR updates." };
  const customer = await getVerifiedCustomer();
  try {
    await postgresPool().query(`
      INSERT INTO public.aftr_enquiries (kind, name, email, message, source, newsletter_consent_at, newsletter_consent_version)
      VALUES ('Newsletter', '', $1, '', $2, now(), $3)
      ON CONFLICT (email) WHERE kind = 'Newsletter' DO UPDATE
      SET newsletter_consent_at = now(), newsletter_consent_version = $3, newsletter_withdrawn_at = NULL, source = $2
      WHERE (aftr_enquiries.newsletter_withdrawn_at IS NULL AND aftr_enquiries.newsletter_consent_at IS NULL)
        OR (aftr_enquiries.newsletter_withdrawn_at IS NOT NULL AND $4::boolean)
    `, [email, source ?? null, newsletterConsentVersion, customer?.email === email]);
    return { message: "Thanks for requesting AFTR updates. You can manage your preference in your account." };
  } catch (error) {
    console.error("AFTR newsletter signup:", (error as NodeJS.ErrnoException).code ?? "database error");
    return { error: "We couldn’t save your newsletter preference. Try again shortly." };
  }
}

export async function submitEnquiry(form: FormData): Promise<FormResult> {
  if (textField(form, "website")) return { message: "Thank you. We received your submission." };
  const kind = enquiryKinds.find(item => item === textField(form, "kind"));
  const source = enquirySources.find(item => item === form.get("source"));
  const name = textField(form, "name", 120);
  const email = textField(form, "email", 254).toLowerCase();
  const message = textField(form, "message", 3000);
  if (!kind || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || (kind !== "Newsletter" && (!name || !message))) {
    return { error: "Enter a valid email and complete the required fields." };
  }
  if (kind === "Newsletter") return subscribeNewsletter(email, source, form);
  try {
    const db = aftrDb();
    const entry = { kind, name, email, message };
    let { error } = await db.from("aftr_enquiries").insert(source ? { ...entry, source } : entry);
    if (source && error?.code === "42703") ({ error } = await db.from("aftr_enquiries").insert(entry));
    if (error) throw error;
  } catch (error) {
    console.error("AFTR enquiry submission:", (error as NodeJS.ErrnoException).code ?? "database error");
    return { error: "We couldn’t save your message right now. Please try again shortly." };
  }
  return { message: "Your message is with the AFTR team." };
}

export async function claimOffer(form: FormData): Promise<FormResult> {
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

export async function saveOfferPass(form: FormData): Promise<FormResult> {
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
