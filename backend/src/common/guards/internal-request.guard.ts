import { CanActivate, ExecutionContext, ForbiddenException, HttpException, Injectable, SetMetadata } from "@nestjs/common";
import type { Request } from "express";
import { timingSafeEqual } from "node:crypto";
import { isIP } from "node:net";
import { serviceHeaders, serviceSignature } from "@/shared/aftr-service-auth";

const workerEndpoint = Symbol("AFTR reminder worker authentication");
export const AuthenticateWithWorkerKey = () => SetMetadata(workerEndpoint, true);

const signatureWindowMs = 30_000;
const replayLimit = 20_000;

export function requireSecret(env: string, min = 32) {
  const secret = process.env[env];
  if (!secret || secret.length < min) throw new Error(`Configure ${env} on the AFTR server.`);
  return secret;
}

export function requestIp(request: Request) {
  const ip = request.get(serviceHeaders.ip);
  return ip && isIP(ip) ? ip : "127.0.0.1";
}

@Injectable()
export class InternalRequestGuard implements CanActivate {
  private readonly nonces = new Map<string, number>();
  private nextSweep = 0;

  canActivate(context: ExecutionContext) {
    if (Reflect.getMetadata(workerEndpoint, context.getHandler())) return true;
    const request = context.switchToHttp().getRequest<Request>();
    const timestamp = request.get(serviceHeaders.timestamp) ?? "";
    const nonce = request.get(serviceHeaders.nonce) ?? "";
    const provided = request.get(serviceHeaders.signature) ?? "";
    const now = Date.now();
    if (!/^\d{13}$/.test(timestamp) || Math.abs(now - Number(timestamp)) > signatureWindowMs ||
        !/^[0-9a-f-]{36}$/.test(nonce) || !/^[a-f0-9]{64}$/.test(provided)) {
      throw new ForbiddenException("Private service endpoint.");
    }
    const expected = serviceSignature(requireSecret("AFTR_INTERNAL_SECRET"), {
      method: request.method,
      path: request.originalUrl,
      timestamp,
      nonce,
      ip: request.get(serviceHeaders.ip) ?? "",
      cookie: request.get("cookie") ?? "",
      authorization: request.get("authorization") ?? "",
      contentType: request.get("content-type") ?? "",
      body: rawBody(request),
    });
    if (!timingSafeEqual(Buffer.from(expected, "hex"), Buffer.from(provided, "hex"))) {
      throw new ForbiddenException("Private service endpoint.");
    }
    if (now >= this.nextSweep) {
      for (const [key, expires] of this.nonces) if (expires < now) this.nonces.delete(key);
      this.nextSweep = now + signatureWindowMs;
    }
    if (this.nonces.has(nonce)) throw new ForbiddenException("Request already used.");
    if (this.nonces.size >= replayLimit) throw new HttpException("Too many requests.", 429);
    this.nonces.set(nonce, Number(timestamp) + signatureWindowMs);
    return true;
  }
}

export function rawBody(request: Request): Buffer {
  return Buffer.isBuffer(request.body) ? request.body : Buffer.alloc(0);
}

const attempts = new Map<string, { count: number; expires: number }>();
let sweepAt = 0;

export function limitRequests(key: string, limit: number, windowMs: number) {
  const now = Date.now();
  if (now >= sweepAt) {
    for (const [item, value] of attempts) if (value.expires <= now) attempts.delete(item);
    sweepAt = now + 60_000;
  }
  const current = attempts.get(key);
  if (current && current.expires > now) {
    if (current.count >= limit) throw new HttpException("Too many requests. Try again shortly.", 429);
    current.count++;
    return;
  }
  if (attempts.size >= 20_000 && !current) throw new HttpException("Too many requests. Try again shortly.", 429);
  attempts.set(key, { count: 1, expires: now + windowMs });
}
