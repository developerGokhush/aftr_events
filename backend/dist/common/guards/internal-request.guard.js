"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.InternalRequestGuard = exports.AuthenticateWithWorkerKey = void 0;
exports.requireSecret = requireSecret;
exports.requestIp = requestIp;
exports.rawBody = rawBody;
exports.limitRequests = limitRequests;
const common_1 = require("@nestjs/common");
const node_crypto_1 = require("node:crypto");
const node_net_1 = require("node:net");
const aftr_service_auth_1 = require("../../shared/aftr-service-auth");
const workerEndpoint = Symbol("AFTR reminder worker authentication");
const AuthenticateWithWorkerKey = () => (0, common_1.SetMetadata)(workerEndpoint, true);
exports.AuthenticateWithWorkerKey = AuthenticateWithWorkerKey;
const signatureWindowMs = 30_000;
const replayLimit = 20_000;
function requireSecret(env, min = 32) {
    const secret = process.env[env];
    if (!secret || secret.length < min)
        throw new Error(`Configure ${env} on the AFTR server.`);
    return secret;
}
function requestIp(request) {
    const ip = request.get(aftr_service_auth_1.serviceHeaders.ip);
    return ip && (0, node_net_1.isIP)(ip) ? ip : "127.0.0.1";
}
let InternalRequestGuard = class InternalRequestGuard {
    nonces = new Map();
    nextSweep = 0;
    canActivate(context) {
        if (Reflect.getMetadata(workerEndpoint, context.getHandler()))
            return true;
        const request = context.switchToHttp().getRequest();
        const timestamp = request.get(aftr_service_auth_1.serviceHeaders.timestamp) ?? "";
        const nonce = request.get(aftr_service_auth_1.serviceHeaders.nonce) ?? "";
        const provided = request.get(aftr_service_auth_1.serviceHeaders.signature) ?? "";
        const now = Date.now();
        if (!/^\d{13}$/.test(timestamp) || Math.abs(now - Number(timestamp)) > signatureWindowMs ||
            !/^[0-9a-f-]{36}$/.test(nonce) || !/^[a-f0-9]{64}$/.test(provided)) {
            throw new common_1.ForbiddenException("Private service endpoint.");
        }
        const expected = (0, aftr_service_auth_1.serviceSignature)(requireSecret("AFTR_INTERNAL_SECRET"), {
            method: request.method,
            path: request.originalUrl,
            timestamp,
            nonce,
            ip: request.get(aftr_service_auth_1.serviceHeaders.ip) ?? "",
            cookie: request.get("cookie") ?? "",
            authorization: request.get("authorization") ?? "",
            contentType: request.get("content-type") ?? "",
            body: rawBody(request),
        });
        if (!(0, node_crypto_1.timingSafeEqual)(Buffer.from(expected, "hex"), Buffer.from(provided, "hex"))) {
            throw new common_1.ForbiddenException("Private service endpoint.");
        }
        if (now >= this.nextSweep) {
            for (const [key, expires] of this.nonces)
                if (expires < now)
                    this.nonces.delete(key);
            this.nextSweep = now + signatureWindowMs;
        }
        if (this.nonces.has(nonce))
            throw new common_1.ForbiddenException("Request already used.");
        if (this.nonces.size >= replayLimit)
            throw new common_1.HttpException("Too many requests.", 429);
        this.nonces.set(nonce, Number(timestamp) + signatureWindowMs);
        return true;
    }
};
exports.InternalRequestGuard = InternalRequestGuard;
exports.InternalRequestGuard = InternalRequestGuard = __decorate([
    (0, common_1.Injectable)()
], InternalRequestGuard);
function rawBody(request) {
    return Buffer.isBuffer(request.body) ? request.body : Buffer.alloc(0);
}
const attempts = new Map();
let sweepAt = 0;
function limitRequests(key, limit, windowMs) {
    const now = Date.now();
    if (now >= sweepAt) {
        for (const [item, value] of attempts)
            if (value.expires <= now)
                attempts.delete(item);
        sweepAt = now + 60_000;
    }
    const current = attempts.get(key);
    if (current && current.expires > now) {
        if (current.count >= limit)
            throw new common_1.HttpException("Too many requests. Try again shortly.", 429);
        current.count++;
        return;
    }
    if (attempts.size >= 20_000 && !current)
        throw new common_1.HttpException("Too many requests. Try again shortly.", 429);
    attempts.set(key, { count: 1, expires: now + windowMs });
}
//# sourceMappingURL=internal-request.guard.js.map