"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.submitEnquiry = submitEnquiry;
exports.claimOffer = claimOffer;
exports.saveOfferPass = saveOfferPass;
const request_context_1 = require("../common/http/request-context");
const database_1 = require("../database/database");
const customer_session_service_1 = require("../auth/customer-session.service");
const customer_paths_1 = require("../shared/customer-paths");
const aftr_model_1 = require("../shared/aftr-model");
const newsletterConsentVersion = "aftr-newsletter-v1";
async function subscribeNewsletter(email, source, form) {
    if (form.get("newsletterConsent") !== "yes")
        return { error: "Choose whether you want to receive AFTR updates." };
    const customer = await (0, customer_session_service_1.getVerifiedCustomer)();
    try {
        await (0, database_1.postgresPool)().query(`
      INSERT INTO public.aftr_enquiries (kind, name, email, message, source, newsletter_consent_at, newsletter_consent_version)
      VALUES ('Newsletter', '', $1, '', $2, now(), $3)
      ON CONFLICT (email) WHERE kind = 'Newsletter' DO UPDATE
      SET newsletter_consent_at = now(), newsletter_consent_version = $3, newsletter_withdrawn_at = NULL, source = $2
      WHERE (aftr_enquiries.newsletter_withdrawn_at IS NULL AND aftr_enquiries.newsletter_consent_at IS NULL)
        OR (aftr_enquiries.newsletter_withdrawn_at IS NOT NULL AND $4::boolean)
    `, [email, source ?? null, newsletterConsentVersion, customer?.email === email]);
        return { message: "Thanks for requesting AFTR updates. You can manage your preference in your account." };
    }
    catch (error) {
        console.error("AFTR newsletter signup:", error.code ?? "database error");
        return { error: "We couldn’t save your newsletter preference. Try again shortly." };
    }
}
async function submitEnquiry(form) {
    if ((0, aftr_model_1.textField)(form, "website"))
        return { message: "Thank you. We received your submission." };
    const kind = aftr_model_1.enquiryKinds.find(item => item === (0, aftr_model_1.textField)(form, "kind"));
    const source = aftr_model_1.enquirySources.find(item => item === form.get("source"));
    const name = (0, aftr_model_1.textField)(form, "name", 120);
    const email = (0, aftr_model_1.textField)(form, "email", 254).toLowerCase();
    const message = (0, aftr_model_1.textField)(form, "message", 3000);
    if (!kind || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || (kind !== "Newsletter" && (!name || !message))) {
        return { error: "Enter a valid email and complete the required fields." };
    }
    if (kind === "Newsletter")
        return subscribeNewsletter(email, source, form);
    try {
        const db = (0, database_1.aftrDb)();
        const entry = { kind, name, email, message };
        let { error } = await db.from("aftr_enquiries").insert(source ? { ...entry, source } : entry);
        if (source && error?.code === "42703")
            ({ error } = await db.from("aftr_enquiries").insert(entry));
        if (error)
            throw error;
    }
    catch (error) {
        console.error("AFTR enquiry submission:", error.code ?? "database error");
        return { error: "We couldn’t save your message right now. Please try again shortly." };
    }
    return { message: "Your message is with the AFTR team." };
}
async function claimOffer(form) {
    const id = (0, aftr_model_1.textField)(form, "offer");
    if (!aftr_model_1.uuidPattern.test(id))
        return { error: "This offer is unavailable." };
    const customer = await (0, customer_session_service_1.getVerifiedCustomer)();
    if (!customer)
        (0, request_context_1.redirect)((0, customer_paths_1.customerLoginPath)("/offers"));
    const { data, error } = await (0, database_1.aftrDb)().rpc("aftr_claim_account_offer", { target_customer: customer.id, target_offer: id });
    if (error) {
        console.error("AFTR customer offer claim:", error.code);
        return { error: "We couldn’t save this pass right now. Please try again." };
    }
    if (!data)
        return { error: "This offer is no longer available." };
    (0, request_context_1.redirect)(`/offers/${data}`);
}
async function saveOfferPass(form) {
    const id = (0, aftr_model_1.textField)(form, "pass");
    if (!aftr_model_1.uuidPattern.test(id))
        return { error: "This offer pass is unavailable." };
    const customer = await (0, customer_session_service_1.getVerifiedCustomer)();
    if (!customer)
        (0, request_context_1.redirect)((0, customer_paths_1.customerLoginPath)(`/offers/${id}`));
    const { data, error } = await (0, database_1.aftrDb)().rpc("aftr_save_account_offer", { target_customer: customer.id, target_pass: id });
    if (error) {
        console.error("AFTR save offer pass:", error.code);
        return { error: "We couldn’t save this pass right now. Please try again." };
    }
    if (!data)
        return { error: "This pass is already linked or you already have a pass for this offer." };
    (0, request_context_1.redirect)("/passes?view=offers");
}
//# sourceMappingURL=public-forms.service.js.map