import { uuidPattern } from "./aftr-model";

export function customerReturnPath(value: unknown) {
  if (typeof value !== "string") return "/passes";
  if (["/", "/account", "/offers", "/dine-in", "/events", "/marketing", "/about", "/passes?view=dining", "/passes?view=offers", "/passes?view=cart"].includes(value)) return value;
  if (/^\/dine-in\/[a-z0-9-]{1,160}$/.test(value)) return value;
  if (value.startsWith("/events/") && uuidPattern.test(value.slice("/events/".length))) return value;
  const checkoutPath = value.endsWith("/checkout?resume=1") ? value.slice(0, -"?resume=1".length) : value;
  if (checkoutPath.startsWith("/events/") && checkoutPath.endsWith("/checkout") &&
    uuidPattern.test(checkoutPath.slice("/events/".length, -"/checkout".length))) return value;
  if (value.startsWith("/bookings/") && uuidPattern.test(value.slice("/bookings/".length))) return value;
  if (value.startsWith("/offers/") && uuidPattern.test(value.slice("/offers/".length))) return value;
  return "/passes";
}

export function customerLoginPath(next: string) {
  return `/passes?next=${encodeURIComponent(customerReturnPath(next))}`;
}
