export const locationCookie = "aftr-neighborhood";

export function browseArea(value: unknown) {
  if (typeof value !== "string" || value.length > 120 || /[\p{Cc}\p{Cf}]/u.test(value)) return "";
  return value.trim().replace(/\s+/gu, " ");
}
