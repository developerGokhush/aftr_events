"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.signInCustomer = signInCustomer;
exports.signOutCustomer = signOutCustomer;
const request_context_1 = require("../common/http/request-context");
const customer_session_service_1 = require("./customer-session.service");
const customer_paths_1 = require("../shared/customer-paths");
const aftr_model_1 = require("../shared/aftr-model");
async function signInCustomer(previous, form) {
    const intent = form.get("intent");
    if (intent === "reset")
        return {};
    if (intent !== "send" && intent !== "resend" && intent !== "verify")
        return { error: "Choose a sign-in option." };
    const rawEmail = form.get("email");
    const email = typeof rawEmail === "string" ? rawEmail.trim().toLowerCase() : "";
    const existingStep = intent !== "send" && previous.email === email ? { email, challenge: previous.challenge } : {};
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
        return { error: "Enter a valid email address." };
    if (intent === "verify") {
        const token = form.get("code");
        const challenge = form.get("challenge");
        if (typeof challenge !== "string" || !aftr_model_1.uuidPattern.test(challenge))
            return { error: "Request a new sign-in code." };
        const step = { email, challenge };
        if (typeof token !== "string" || !/^\d{6}$/.test(token.trim()))
            return { ...step, error: "Enter the six-digit code from your email." };
        try {
            const result = await (0, customer_session_service_1.verifyCustomerCode)(email, challenge, token.trim());
            if (result === "locked")
                return { ...step, error: "Too many attempts. Request a new code." };
            if (result !== "verified")
                return { ...step, error: "That code is invalid or expired. Try again or request a new code." };
        }
        catch (error) {
            console.error("AFTR customer verification:", error instanceof Error ? error.message : "Customer verification failed");
            return { ...step, error: "We couldn’t verify your code right now. Try again shortly." };
        }
        if (form.get("inline") === "true")
            return { signedIn: true };
        (0, request_context_1.redirect)((0, customer_paths_1.customerReturnPath)(form.get("next")));
    }
    try {
        const challenge = await (0, customer_session_service_1.issueCustomerCode)(email);
        if (!challenge)
            return { ...existingStep, error: "Too many code requests. Wait before requesting another code." };
        return { email, challenge, message: "Check your inbox for your sign-in code." };
    }
    catch (error) {
        console.error("AFTR customer code delivery:", error instanceof Error ? error.message : "Customer code delivery failed");
        return { ...existingStep, error: "We couldn’t send a code right now. Try again shortly." };
    }
}
async function signOutCustomer() {
    await (0, customer_session_service_1.revokeCustomerSession)();
    (0, request_context_1.redirect)("/");
}
//# sourceMappingURL=customer-auth.service.js.map