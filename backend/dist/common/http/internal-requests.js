"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.readInternal = readInternal;
exports.submitInternal = submitInternal;
exports.forwardInternal = forwardInternal;
const common_1 = require("@nestjs/common");
const organizer_session_service_1 = require("../../auth/organizer-session.service");
const internal_request_guard_1 = require("../guards/internal-request.guard");
const forwarded_request_1 = require("./forwarded-request");
const form_submission_dto_1 = require("./form-submission.dto");
const request_context_1 = require("./request-context");
async function requireOrganizer() {
    if (!await (0, organizer_session_service_1.isAdmin)())
        throw new common_1.ForbiddenException("Organizer sign-in required.");
}
async function readInternal(request, response, run, access = "public") {
    (0, internal_request_guard_1.limitRequests)(`read:${(0, internal_request_guard_1.requestIp)(request)}`, 600, 60_000);
    const params = new URL(request.originalUrl, "http://localhost").searchParams;
    const { data, cache } = await (0, request_context_1.withSession)(request.get("cookie") ?? "", async () => {
        if (access === "organizer")
            await requireOrganizer();
        const data = await run(params);
        return { data, cache: (0, request_context_1.requestCacheStatus)() };
    });
    if (cache)
        response.setHeader("X-Aftr-Cache", cache);
    response.type("application/json").send(JSON.stringify(data, (key, value) => {
        if (key !== "error" || !value || typeof value !== "object" || !("code" in value))
            return value;
        return { code: value.code };
    }));
}
async function submitInternal(request, run, access = "public") {
    const input = (0, form_submission_dto_1.parseFormSubmission)(request);
    (0, internal_request_guard_1.limitRequests)(`action:${(0, internal_request_guard_1.requestIp)(request)}`, 90, 60_000);
    return (0, request_context_1.withSession)(request.get("cookie") ?? "", async () => {
        if (access === "organizer")
            await requireOrganizer();
        try {
            const data = await run(input);
            return { data: data ?? null, ...(0, request_context_1.actionEffects)() };
        }
        catch (error) {
            if (!(error instanceof request_context_1.ActionRedirect))
                throw error;
            return { data: null, redirect: error.location, ...(0, request_context_1.actionEffects)() };
        }
    });
}
function forwardInternal(request, response, run, options = {}) {
    if (request.method !== "GET" && request.method !== "POST")
        throw new common_1.NotFoundException();
    if (request.method === "POST") {
        const contentType = request.get("content-type")?.split(";", 1)[0]?.toLowerCase();
        const expected = options.contentType ?? "application/json";
        if (contentType !== expected || (expected === "application/json" && (0, internal_request_guard_1.rawBody)(request).length > 192_000)) {
            throw new common_1.BadRequestException("Invalid request payload.");
        }
    }
    const ip = (0, internal_request_guard_1.requestIp)(request);
    if (options.paymentWebhook)
        (0, internal_request_guard_1.limitRequests)(`payment-webhook:${ip}`, 1_500, 60_000);
    else
        (0, internal_request_guard_1.limitRequests)(`http:${ip}`, 180, 60_000);
    if (options.rateKey)
        (0, internal_request_guard_1.limitRequests)(`${options.rateKey}:${ip}`, 24, 60_000);
    return (0, request_context_1.withSession)(request.get("cookie") ?? "", async () => {
        const result = options.access === "organizer" && !await (0, organizer_session_service_1.isAdmin)()
            ? Response.json({ error: "Organizer sign-in required." }, { status: 401 })
            : await run((0, forwarded_request_1.forwardedRequest)(request));
        await (0, forwarded_request_1.sendResponse)(response, result);
    });
}
//# sourceMappingURL=internal-requests.js.map