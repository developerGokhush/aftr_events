"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.forwardedRequest = forwardedRequest;
exports.sendResponse = sendResponse;
const internal_request_guard_1 = require("../guards/internal-request.guard");
function forwardedRequest(raw) {
    const publicOrigin = process.env.AFTR_PUBLIC_ORIGIN;
    const url = new URL(publicOrigin);
    url.search = raw.originalUrl.includes("?") ? raw.originalUrl.slice(raw.originalUrl.indexOf("?")) : "";
    const headers = new Headers();
    for (const name of ["authorization", "content-type", "origin", "sec-fetch-site"]) {
        const value = raw.get(name);
        if (value)
            headers.set(name, value);
    }
    return new Request(url, { method: raw.method, headers, ...(raw.method === "POST" && { body: Uint8Array.from((0, internal_request_guard_1.rawBody)(raw)) }) });
}
async function sendResponse(response, result) {
    for (const name of ["content-type", "content-disposition", "location"]) {
        const value = result.headers.get(name);
        if (value)
            response.setHeader(name, value);
    }
    response.status(result.status).send(Buffer.from(await result.arrayBuffer()));
}
//# sourceMappingURL=forwarded-request.js.map