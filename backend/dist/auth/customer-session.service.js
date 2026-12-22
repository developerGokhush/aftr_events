"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.issueCustomerCode = issueCustomerCode;
exports.verifyCustomerCode = verifyCustomerCode;
exports.getCustomerSession = getCustomerSession;
exports.getVerifiedCustomer = getVerifiedCustomer;
exports.revokeCustomerSession = revokeCustomerSession;
exports.revokeAllCustomerSessions = revokeAllCustomerSessions;
const node_crypto_1 = require("node:crypto");
const request_context_1 = require("../common/http/request-context");
const nodemailer_1 = __importDefault(require("nodemailer"));
const database_1 = require("../database/database");
const customerCookie = "aftr-customer-session";
const sessionSeconds = 7 * 24 * 60 * 60;
const tokenPattern = /^[A-Za-z0-9_-]{43}$/;
function sessionHash(token) {
    return (0, node_crypto_1.createHash)("sha256").update(token).digest("hex");
}
function otpHash(email, challenge, code) {
    const secret = process.env.AFTR_CUSTOMER_AUTH_SECRET;
    if (!secret || secret.length < 32)
        throw new Error("AFTR customer OTP secret is missing.");
    return (0, node_crypto_1.createHmac)("sha256", secret).update(JSON.stringify([email, challenge, code])).digest("hex");
}
async function deliverCode(email, code) {
    const { SMTP_HOST, SMTP_PORT, SMTP_EMAIL, SMTP_PASSWORD } = process.env;
    const port = Number(SMTP_PORT);
    if (!SMTP_HOST || !SMTP_EMAIL || !SMTP_PASSWORD || !Number.isInteger(port) || port < 1 || port > 65535) {
        throw new Error("AFTR customer SMTP configuration is missing.");
    }
    const secure = process.env.SMTP_SECURE ? process.env.SMTP_SECURE === "true" : port === 465;
    const transport = nodemailer_1.default.createTransport({ host: SMTP_HOST, port, secure, requireTLS: !secure,
        auth: { user: SMTP_EMAIL, pass: SMTP_PASSWORD }, connectionTimeout: 6000, greetingTimeout: 6000, socketTimeout: 10000,
        disableFileAccess: true, disableUrlAccess: true,
    });
    await transport.sendMail({ from: { name: "AFTR.HYD", address: SMTP_EMAIL }, to: email,
        subject: "Your AFTR sign-in code", text: `Your AFTR sign-in code is ${code}. It expires in 5 minutes.`,
        html: `<p>Your AFTR sign-in code is <strong>${code}</strong>.</p><p>It expires in 5 minutes.</p>`,
    });
}
async function issueCustomerCode(email) {
    const challenge = (0, node_crypto_1.randomUUID)();
    const code = String((0, node_crypto_1.randomInt)(100000, 1000000));
    const db = (0, database_1.aftrDb)();
    const minuteLimit = Number(process.env.AFTR_OTP_PER_MINUTE ?? 60);
    if (!Number.isInteger(minuteLimit) || minuteLimit < 60 || minuteLimit > 1500)
        throw new Error("Set AFTR_OTP_PER_MINUTE between 60 and 1500.");
    const { data, error } = await db.rpc("aftr_issue_customer_otp", {
        target_email: email, new_challenge: challenge, new_hash: otpHash(email, challenge, code),
        ...(minuteLimit !== 60 && { minute_limit: minuteLimit }),
    });
    if (error)
        throw new Error(`Could not issue AFTR OTP (${error.code}).`);
    if (!data)
        return null;
    try {
        await deliverCode(email, code);
    }
    catch {
        await db.from("aftr_customer_otps").update({ used: true }).eq("email", email).eq("challenge", challenge);
        throw new Error("AFTR OTP email could not be delivered.");
    }
    return challenge;
}
function clearLegacyCustomerCookies(jar) {
    for (const { name } of jar.getAll()) {
        if (name === "aftr-customer" || name.startsWith("aftr-customer.") || name === "aftr-customer-code-verifier")
            jar.delete(name);
    }
}
function clearCustomerSessionCookies(jar) {
    jar.delete(customerCookie);
    clearLegacyCustomerCookies(jar);
}
async function verifyCustomerCode(email, challenge, code) {
    const token = (0, node_crypto_1.randomBytes)(32).toString("base64url");
    const { data, error } = await (0, database_1.aftrDb)().rpc("aftr_verify_customer_otp", {
        target_email: email, target_challenge: challenge, candidate_hash: otpHash(email, challenge, code), new_token_hash: sessionHash(token),
    });
    if (error)
        throw new Error(`Could not verify AFTR OTP (${error.code}).`);
    if (data === "verified") {
        const jar = await (0, request_context_1.cookies)();
        clearLegacyCustomerCookies(jar);
        jar.set(customerCookie, token, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: sessionSeconds });
    }
    return data === "verified" ? "verified" : data === "locked" ? "locked" : "invalid";
}
async function getCustomerSession() {
    const token = (await (0, request_context_1.cookies)()).get(customerCookie)?.value;
    if (!token || !tokenPattern.test(token))
        return { customer: null, unavailable: false };
    const { data, error } = await (0, database_1.aftrDb)().from("aftr_customer_sessions")
        .select("customer:aftr_customers!inner(id,email)").eq("token_hash", sessionHash(token)).gt("expires_at", new Date().toISOString())
        .not("customer.verified_at", "is", null).maybeSingle();
    if (error)
        console.error("AFTR customer session lookup:", error.code);
    return { customer: data?.customer ?? null, unavailable: Boolean(error) };
}
async function getVerifiedCustomer() {
    return (await getCustomerSession()).customer;
}
async function revokeCustomerSession() {
    const jar = await (0, request_context_1.cookies)();
    const token = jar.get(customerCookie)?.value;
    if (token && tokenPattern.test(token)) {
        const { error } = await (0, database_1.aftrDb)().from("aftr_customer_sessions").delete().eq("token_hash", sessionHash(token));
        if (error)
            console.error("AFTR customer sign-out:", error.code);
    }
    clearCustomerSessionCookies(jar);
}
async function revokeAllCustomerSessions() {
    const customer = await getVerifiedCustomer();
    if (customer) {
        const { error } = await (0, database_1.aftrDb)().from("aftr_customer_sessions").delete().eq("customer_id", customer.id);
        if (error)
            return false;
    }
    clearCustomerSessionCookies(await (0, request_context_1.cookies)());
    return true;
}
//# sourceMappingURL=customer-session.service.js.map