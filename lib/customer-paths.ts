import { uuidPattern } from "./aftr-model";

export function customerReturnPath(value: unknown) {
  if (typeof value !== "string") return "/passes";
  if (["/", "/account", "/offers", "/dine-in", "/events", "/marketing", "/about", "/passes?view=dining", "/passes?view=offers"].includes(value)) return value;
  if (/^\/dine-in\/[a-z0-9-]{1,160}$/.test(value)) return value;
  if (value.startsWith("/events/") && uuidPattern.test(value.slice("/events/".length))) return value;
  if (value.startsWith("/events/") && value.endsWith("/checkout") && uuidPattern.test(value.slice("/events/".length, -"/checkout".length))) return value;
  if (value.startsWith("/offers/") && uuidPattern.test(value.slice("/offers/".length))) return value;
  return "/passes";
}

export function customerLoginPath(next: string) {
  return `/passes?next=${encodeURIComponent(customerReturnPath(next))}`;
}
