import "server-only";
import { randomUUID } from "node:crypto";
import { isIP } from "node:net";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { aftrSessionCookie, serviceHeaders, serviceSignature } from "@/shared/aftr-service-auth";
import type { ActionResponse, AftrActionResponses, AftrHttpOperation, AftrReadResponses } from "@/shared/contracts/aftr-api";
import type { CustomerSignInResult } from "@/shared/aftr-forms";

type ReadName = keyof AftrReadResponses;
type Params = Record<string, string | number | readonly string[] | undefined>;
const maxBody = 4 * 1024 * 1024;

class BackendUnavailable extends Error {}

function internalUrl(path: string) {
  const defaultPort = process.env.NODE_ENV === "production" ? 3200 : 5010;
  const base = new URL(process.env.AFTR_BACKEND_URL ?? `http://localhost:${defaultPort}`);
  const local = base.protocol === "http:" && ["localhost", "127.0.0.1"].includes(base.hostname) && /^\/(?:dev\/?|prod\/?)?$/.test(base.pathname);
  const hosted = base.origin === "https://api.aftr.wtf" && /^\/(dev|prod)\/?$/.test(base.pathname);
  if ((!local && !hosted) || base.username || base.password || base.search || base.hash) throw new BackendUnavailable();
  return new URL(base.pathname.replace(/\/$/, "") + path, base.origin);
}

async function send(path: string, method = "GET", body?: Uint8Array<ArrayBuffer>, contentType = "", authorization = "") {
  const secret = process.env.AFTR_INTERNAL_SECRET;
  if (!secret || secret.length < 32) throw new BackendUnavailable();
  const url = internalUrl(path);
  const [jar, request] = await Promise.all([cookies(), headers()]);
  const cookie = jar.getAll().filter(({ name }) => aftrSessionCookie(name))
    .map(({ name, value }) => `${name}=${encodeURIComponent(value)}`).join("; ");
  const proxyIp = process.env.AFTR_TRUST_LOCAL_PROXY === "1" ? request.get("x-real-ip") : null;
  const ip = proxyIp && isIP(proxyIp) ? proxyIp : "127.0.0.1";
  const timestamp = String(Date.now());
  const nonce = randomUUID();
  const signature = serviceSignature(secret, {
    method, path: url.pathname + url.search, nonce, timestamp, ip, cookie, authorization, contentType,
    body: body ?? new Uint8Array(),
  });
  try {
    return await fetch(url, {
      method, body, cache: "no-store", redirect: "manual", signal: AbortSignal.timeout(22_000),
      headers: {
        [serviceHeaders.timestamp]: timestamp, [serviceHeaders.nonce]: nonce, [serviceHeaders.signature]: signature,
        [serviceHeaders.ip]: ip, ...(cookie && { cookie }), ...(authorization && { authorization }),
        ...(contentType && { "content-type": contentType }),
      },
    });
  } catch { throw new BackendUnavailable(); }
}

function queryString(params: Params) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined) continue;
    if (Array.isArray(value)) for (const item of value) query.append(key, item);
    else query.append(key, String(value));
  }
  return query.size ? `?${query}` : "";
}

const read = cache(async (path: string) => {
  const result = await send(path);
  if (!result.ok) throw new BackendUnavailable();
  return result.json();
});

export function backendRead<Name extends ReadName>(name: Name, params: Params = {}): Promise<AftrReadResponses[Name]> {
  return read(`/internal/read/${name}${queryString(params)}`);
}

function isLocalPath(value: string) {
  return value.startsWith("/") && !value.startsWith("//") && !value.includes("\\") && !/[\x00-\x1f]/.test(value);
}

function isPaymentRedirect(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password && !url.port &&
      ["rzp.io", "razorpay.com", "pages.razorpay.com"].includes(url.hostname);
  } catch { return false; }
}

export async function backendAction<Name extends keyof AftrActionResponses>(
  name: Name, form = new FormData(), args: (string | null)[] = [], previous: CustomerSignInResult = {},
): Promise<AftrActionResponses[Name]> {
  type Result = AftrActionResponses[Name];
  let result: ActionResponse<Result>;
  try {
    const entries = [...form.entries()].filter(([key]) => !key.startsWith("$ACTION_"));
    if (entries.some(([, value]) => typeof value !== "string")) return { error: "Unsupported form attachment." } as Result;
    const body = new TextEncoder().encode(JSON.stringify({ entries, args, previous }));
    const response = await send(`/internal/actions/${name}`, "POST", body, "application/json");
    if (response.status === 429) return { error: "Too many attempts. Try again shortly." } as Result;
    if (!response.ok) throw new BackendUnavailable();
    result = await response.json();
  } catch {
    return { error: "AFTR is temporarily unavailable. Try again shortly." } as Result;
  }
  if (result.cookies.length) {
    const jar = await cookies();
    for (const cookie of result.cookies) {
      if (!aftrSessionCookie(cookie.name)) continue;
      if (cookie.options) jar.set(cookie.name, cookie.value, cookie.options);
      else jar.delete(cookie.name);
    }
  }
  for (const [path, scope] of result.refresh) if (isLocalPath(path)) revalidatePath(path, scope ?? undefined);
  if (result.redirect && (isLocalPath(result.redirect) || (name === "manage-dining-payment" && isPaymentRedirect(result.redirect)))) {
    redirect(result.redirect);
  }
  return result.data;
}

export function sameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  const site = request.headers.get("sec-fetch-site");
  if (site === "cross-site" || site === "same-site") return false;
  if (!origin) return true;
  try { return origin === new URL(process.env.AFTR_PUBLIC_ORIGIN || request.url).origin; }
  catch { return false; }
}

export async function readBody(request: Request, limit = maxBody) {
  if (!request.body) return undefined;
  if (Number(request.headers.get("content-length")) > limit) return null;
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > limit) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  return Uint8Array.from(Buffer.concat(chunks, size));
}

export async function backendHttp(name: AftrHttpOperation, request: Request, params?: Params) {
  const headers = new Headers({ "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow" });
  if (request.method !== "GET" && !sameOrigin(request)) return Response.json({ error: "Cross-origin requests are not allowed." }, { status: 403, headers });
  try {
    const body = await readBody(request);
    if (body === null) return Response.json({ error: "This request is too large." }, { status: 413, headers });
    const search = params ? queryString(params) : new URL(request.url).search;
    const authorization = name === "reminders" || name === "reminder-assets" ? request.headers.get("authorization") ?? "" : "";
    const backend = await send(`/internal/http/${name}${search}`, request.method, body,
      request.headers.get("content-type") ?? "", authorization);
    for (const key of ["content-type", "content-disposition", "location"]) {
      const value = backend.headers.get(key);
      if (value) headers.set(key, value);
    }
    return new Response(backend.body, { status: backend.status, headers });
  } catch {
    return Response.json({ error: "AFTR is temporarily unavailable. Try again shortly." }, { status: 503, headers });
  }
}

export async function forwardRazorpayWebhook(request: Request) {
  const signature = request.headers.get("x-razorpay-signature");
  if (!signature || !/^[a-f0-9]{64}$/i.test(signature)) return Response.json({ error: "Invalid webhook signature." }, { status: 401 });
  try {
    const body = await readBody(request, 192_000);
    if (!body) return Response.json({ error: "Invalid webhook body." }, { status: 400 });
    const response = await send("/internal/http/razorpay-webhook", "POST", body, "application/json", signature);
    return new Response(response.body, { status: response.status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "Payment webhook is temporarily unavailable." }, { status: 503 });
  }
}
