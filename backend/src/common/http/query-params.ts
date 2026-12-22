import { BadRequestException } from "@nestjs/common";
import { uuidPattern } from "@/shared/aftr-model";

export const newestFirst = { ascending: false };
export const invalidInput = () => new BadRequestException("Invalid AFTR request.");

export function idOf(params: URLSearchParams, key = "id") {
  const value = params.get(key);
  if (!value || !uuidPattern.test(value)) throw invalidInput();
  return value;
}

export function pageOf(params: URLSearchParams) {
  const value = params.get("page") ?? "1";
  if (!/^\d{1,6}$/.test(value) || Number(value) < 1 || Number(value) > 100_000) throw invalidInput();
  return Number(value);
}

