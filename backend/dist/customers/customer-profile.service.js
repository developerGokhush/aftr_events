"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.saveProfile = saveProfile;
exports.saveCheckoutProfile = saveCheckoutProfile;
exports.signOutEverywhere = signOutEverywhere;
exports.unsubscribeNewsletter = unsubscribeNewsletter;
const request_context_1 = require("../common/http/request-context");
const request_context_2 = require("../common/http/request-context");
const database_1 = require("../database/database");
const customer_session_service_1 = require("../auth/customer-session.service");
const customer_paths_1 = require("../shared/customer-paths");
const checkout_values_1 = require("../shared/checkout-values");
async function saveProfile(form) {
    const customer = await (0, customer_session_service_1.getVerifiedCustomer)();
    if (!customer)
        (0, request_context_2.redirect)((0, customer_paths_1.customerLoginPath)("/account"));
    const rawName = form.get("name");
    const rawPhone = form.get("phone");
    if (typeof rawName !== "string" || typeof rawPhone !== "string")
        return { error: "Enter your profile details." };
    const name = rawName.trim();
    const phone = rawPhone.trim().replace(/[\s().-]/g, "");
    if (name.length > 200 || /\p{Cc}/u.test(name))
        return { error: "Enter a name of up to 200 characters." };
    if (rawPhone.length > 32 || (rawPhone.trim() && !/^\+?\d{7,15}$/.test(phone))) {
        return { error: "Enter a valid phone number, or leave the field blank." };
    }
    return updateProfile(customer.id, name || null, phone || null);
}
async function saveCheckoutProfile(form, expectedCustomerId) {
    const { customer, unavailable } = await (0, customer_session_service_1.getCustomerSession)();
    if (unavailable)
        return { error: "We couldn’t save your attendee details to your profile." };
    if (!customer || expectedCustomerId !== customer.id)
        return { error: "Your sign-in changed. Reload checkout to continue.", sessionChanged: true };
    const details = (0, checkout_values_1.checkoutAttendee)(form.get("name"), form.get("phone"));
    if (!details)
        return { error: "Enter your full name and a valid 10-digit Indian mobile number." };
    return updateProfile(customer.id, details.name, details.phone);
}
async function updateProfile(customerId, name, phone) {
    const { data, error } = await (0, database_1.aftrDb)().from("aftr_customers")
        .update({ display_name: name, contact_phone: phone }).eq("id", customerId).select("id").maybeSingle();
    if (error || !data)
        return { error: "We couldn’t save your profile. Try again." };
    (0, request_context_1.revalidatePath)("/account");
    return { message: "Profile saved." };
}
async function signOutEverywhere() {
    if (!await (0, customer_session_service_1.revokeAllCustomerSessions)())
        return { error: "We couldn’t sign out all devices. Try again." };
    (0, request_context_2.redirect)("/");
}
async function unsubscribeNewsletter() {
    const customer = await (0, customer_session_service_1.getVerifiedCustomer)();
    if (!customer)
        (0, request_context_2.redirect)((0, customer_paths_1.customerLoginPath)("/account"));
    const { error } = await (0, database_1.aftrDb)().from("aftr_enquiries").update({ newsletter_withdrawn_at: new Date().toISOString() })
        .eq("kind", "Newsletter").eq("email", customer.email).is("newsletter_withdrawn_at", null);
    if (error)
        return { error: "We couldn’t update your newsletter preference. Try again or contact AFTR." };
    return { message: "AFTR newsletter emails are turned off for this address." };
}
//# sourceMappingURL=customer-profile.service.js.map