import { redirect } from "../common/http/request-context";
import { issueCustomerCode, revokeCustomerSession, verifyCustomerCode } from "./customer-session.service";
import { customerReturnPath } from "@/shared/customer-paths";
import { uuidPattern } from "@/shared/aftr-model";

import type { CustomerSignInResult } from "@/shared/aftr-forms";

export async function signInCustomer(previous: CustomerSignInResult, form: FormData): Promise<CustomerSignInResult> {
  const intent = form.get("intent");
  if (intent === "reset") return {};
  if (intent !== "send" && intent !== "resend" && intent !== "verify") return { error: "Choose a sign-in option." };
  const rawEmail = form.get("email");
  const email = typeof rawEmail === "string" ? rawEmail.trim().toLowerCase() : "";
  const existingStep = intent !== "send" && previous.email === email ? { email, challenge: previous.challenge } : {};
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Enter a valid email address." };

  if (intent === "verify") {
    const token = form.get("code");
    const challenge = form.get("challenge");
    if (typeof challenge !== "string" || !uuidPattern.test(challenge)) return { error: "Request a new sign-in code." };
    const step = { email, challenge };
    if (typeof token !== "string" || !/^\d{6}$/.test(token.trim())) return { ...step, error: "Enter the six-digit code from your email." };
    try {
      const result = await verifyCustomerCode(email, challenge, token.trim());
      if (result === "locked") return { ...step, error: "Too many attempts. Request a new code." };
      if (result !== "verified") return { ...step, error: "That code is invalid or expired. Try again or request a new code." };
    } catch (error) {
      console.error("AFTR customer verification:", error instanceof Error ? error.message : "Customer verification failed");
      return { ...step, error: "We couldn’t verify your code right now. Try again shortly." };
    }
    if (form.get("inline") === "true") return { signedIn: true };
    redirect(customerReturnPath(form.get("next")));
  }

  try {
    const challenge = await issueCustomerCode(email);
    if (!challenge) return { ...existingStep, error: "Too many code requests. Wait before requesting another code." };
    return { email, challenge, message: "Check your inbox for your sign-in code." };
  } catch (error) {
    console.error("AFTR customer code delivery:", error instanceof Error ? error.message : "Customer code delivery failed");
    return { ...existingStep, error: "We couldn’t send a code right now. Try again shortly." };
  }
}

export async function signOutCustomer() {
  await revokeCustomerSession();
  redirect("/");
}
