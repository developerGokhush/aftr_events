import { createHmac, createHash, timingSafeEqual } from "node:crypto";
import { cookies } from "../common/http/request-context";
import { redirect } from "../common/http/request-context";

const cookieName = "aftr-admin";
const sessionSeconds = 60 * 60 * 8;

export function adminConfigured() {
  return (process.env.AFTR_ADMIN_PASSWORD?.length ?? 0) >= 16 && (process.env.AFTR_ADMIN_SESSION_SECRET?.length ?? 0) >= 32;
}

function digest(value: string) {
  return createHash("sha256").update(value).digest();
}

function sign(expires: string) {
  return createHmac("sha256", process.env.AFTR_ADMIN_SESSION_SECRET!).update(`aftr-admin.v2.${expires}`).digest("hex");
}

export async function isAdmin() {
  const token = (await cookies()).get(cookieName)?.value;
  if (!adminConfigured() || !token) return false;
  const [expires, signature, ...rest] = token?.split(".") ?? [];
  return Boolean(expires && signature && !rest.length && /^\d+$/.test(expires) &&
    Number(expires) > Date.now() && timingSafeEqual(digest(signature), digest(sign(expires))));
}

export async function requireAdmin() {
  if (!await isAdmin()) redirect("/admin");
}

export async function startAdminSession(password: string) {
  if (!adminConfigured() || !timingSafeEqual(digest(password), digest(process.env.AFTR_ADMIN_PASSWORD!))) return false;
  const expires = String(Date.now() + sessionSeconds * 1000);
  (await cookies()).set(cookieName, `${expires}.${sign(expires)}`, {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/", maxAge: sessionSeconds,
  });
  return true;
}

export async function endAdminSession() {
  (await cookies()).delete(cookieName);
}
