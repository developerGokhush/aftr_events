import { BadRequestException, ForbiddenException, NotFoundException } from "@nestjs/common";
import type { Request as ExpressRequest, Response as ExpressResponse } from "express";
import type { AftrReadResponses } from "@/shared/contracts/aftr-api";
import { isAdmin } from "../../auth/organizer-session.service";
import { limitRequests, rawBody, requestIp } from "../guards/internal-request.guard";
import { forwardedRequest, sendResponse } from "./forwarded-request";
import { parseFormSubmission, type FormSubmission } from "./form-submission.dto";
import { ActionRedirect, actionEffects, requestCacheStatus, withSession } from "./request-context";

type Access = "public" | "organizer";
type ActionHandler = (input: FormSubmission) => Promise<unknown>;
type HttpHandler = (request: Request) => Promise<Response>;

async function requireOrganizer() {
  if (!await isAdmin()) throw new ForbiddenException("Organizer sign-in required.");
}

export async function readInternal<Name extends keyof AftrReadResponses>(
  request: ExpressRequest,
  response: ExpressResponse,
  run: (params: URLSearchParams) => Promise<AftrReadResponses[Name]>,
  access: Access = "public",
) {
  limitRequests(`read:${requestIp(request)}`, 600, 60_000);
  const params = new URL(request.originalUrl, "http://localhost").searchParams;
  const { data, cache } = await withSession(request.get("cookie") ?? "", async () => {
    if (access === "organizer") await requireOrganizer();
    const data = await run(params);
    return { data, cache: requestCacheStatus() };
  });

  if (cache) response.setHeader("X-Aftr-Cache", cache);
  response.type("application/json").send(JSON.stringify(data, (key, value: unknown) => {
    if (key !== "error" || !value || typeof value !== "object" || !("code" in value)) return value;
    return { code: value.code };
  }));
}

export async function submitInternal(request: ExpressRequest, run: ActionHandler, access: Access = "public") {
  const input = parseFormSubmission(request);
  limitRequests(`action:${requestIp(request)}`, 90, 60_000);

  return withSession(request.get("cookie") ?? "", async () => {
    if (access === "organizer") await requireOrganizer();
    try {
      const data = await run(input);
      return { data: data ?? null, ...actionEffects() };
    } catch (error) {
      if (!(error instanceof ActionRedirect)) throw error;
      return { data: null, redirect: error.location, ...actionEffects() };
    }
  });
}

export function forwardInternal(
  request: ExpressRequest,
  response: ExpressResponse,
  run: HttpHandler,
  options: { contentType?: "application/json" | "multipart/form-data"; access?: Access; rateKey?: string; paymentWebhook?: boolean } = {},
) {
  if (request.method !== "GET" && request.method !== "POST") throw new NotFoundException();

  if (request.method === "POST") {
    const contentType = request.get("content-type")?.split(";", 1)[0]?.toLowerCase();
    const expected = options.contentType ?? "application/json";
    if (contentType !== expected || (expected === "application/json" && rawBody(request).length > 192_000)) {
      throw new BadRequestException("Invalid request payload.");
    }
  }

  const ip = requestIp(request);
  if (options.paymentWebhook) limitRequests(`payment-webhook:${ip}`, 1_500, 60_000);
  else limitRequests(`http:${ip}`, 180, 60_000);
  if (options.rateKey) limitRequests(`${options.rateKey}:${ip}`, 24, 60_000);

  return withSession(request.get("cookie") ?? "", async () => {
    const result = options.access === "organizer" && !await isAdmin()
      ? Response.json({ error: "Organizer sign-in required." }, { status: 401 })
      : await run(forwardedRequest(request));
    await sendResponse(response, result);
  });
}
