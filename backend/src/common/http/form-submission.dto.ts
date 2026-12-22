import { BadRequestException } from "@nestjs/common";
import { rawBody } from "../guards/internal-request.guard";
import type { Request } from "express";
import type { CustomerSignInResult } from "@/shared/aftr-forms";

export type FormSubmission = { form: FormData; args: (string | null)[]; previous: CustomerSignInResult };

export function parseFormSubmission(request: Request): FormSubmission {
  if (request.get("content-type") !== "application/json" || rawBody(request).length > 192_000) {
    throw new BadRequestException("Invalid form payload.");
  }
  let record: { entries?: unknown; args?: unknown; previous?: CustomerSignInResult };
  try { record = JSON.parse(rawBody(request).toString("utf8")); }
  catch { throw new BadRequestException("Invalid form payload."); }
  const { entries, args, previous } = record ?? {};
  if (!Array.isArray(entries) || entries.length > 500 || !Array.isArray(args) || args.length > 2 ||
      !args.every(value => value === null || (typeof value === "string" && value.length <= 100))) {
    throw new BadRequestException("Invalid form fields.");
  }
  const form = new FormData();
  for (const entry of entries) {
    if (!Array.isArray(entry) || entry.length !== 2 || typeof entry[0] !== "string" || entry[0].length > 100 ||
        typeof entry[1] !== "string" || entry[1].length > 16_000) throw new BadRequestException("Invalid form field.");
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

