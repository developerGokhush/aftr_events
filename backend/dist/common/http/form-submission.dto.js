"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.parseFormSubmission = parseFormSubmission;
const common_1 = require("@nestjs/common");
const internal_request_guard_1 = require("../guards/internal-request.guard");
function parseFormSubmission(request) {
    if (request.get("content-type") !== "application/json" || (0, internal_request_guard_1.rawBody)(request).length > 192_000) {
        throw new common_1.BadRequestException("Invalid form payload.");
    }
    let record;
    try {
        record = JSON.parse((0, internal_request_guard_1.rawBody)(request).toString("utf8"));
    }
    catch {
        throw new common_1.BadRequestException("Invalid form payload.");
    }
    const { entries, args, previous } = record ?? {};
    if (!Array.isArray(entries) || entries.length > 500 || !Array.isArray(args) || args.length > 2 ||
        !args.every(value => value === null || (typeof value === "string" && value.length <= 100))) {
        throw new common_1.BadRequestException("Invalid form fields.");
    }
    const form = new FormData();
    for (const entry of entries) {
        if (!Array.isArray(entry) || entry.length !== 2 || typeof entry[0] !== "string" || entry[0].length > 100 ||
            typeof entry[1] !== "string" || entry[1].length > 16_000)
            throw new common_1.BadRequestException("Invalid form field.");
        form.append(entry[0], entry[1]);
    }
    return {
        form, args,
        previous: {
            email: typeof previous?.email === "string" ? previous.email.slice(0, 254) : undefined,
            challenge: typeof previous?.challenge === "string" ? previous.challenge.slice(0, 36) : undefined,
        },
    };
}
//# sourceMappingURL=form-submission.dto.js.map