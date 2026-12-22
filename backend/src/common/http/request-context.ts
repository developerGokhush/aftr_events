import { AsyncLocalStorage } from "node:async_hooks";
import { parse } from "cookie";
import { aftrSessionCookie } from "@/shared/aftr-service-auth";

import type { SessionCookie } from "@/shared/contracts/aftr-api";

class RequestCookies {
  private readonly values: Record<string, string | undefined>;
  readonly changes: SessionCookie[] = [];

  constructor(header: string) {
    this.values = Object.fromEntries(Object.entries(parse(header)).filter(([name]) => aftrSessionCookie(name)));
  }

  get(name: string) {
    const value = this.values[name];
    return value === undefined ? undefined : { name, value };
  }

  getAll() {
    return Object.entries(this.values).map(([name, value]) => ({ name, value }));
  }

  set(name: string, value: string, options: NonNullable<SessionCookie["options"]>) {
    if (!aftrSessionCookie(name)) throw new Error("Unexpected session cookie.");
    this.values[name] = value;
    this.changes.push({ name, value, options });
  }

  delete(name: string) {
    if (!aftrSessionCookie(name)) throw new Error("Unexpected session cookie.");
    delete this.values[name];
    this.changes.push({ name, value: "" });
  }
}

type CacheStatus = "hit" | "miss" | "coalesced";
const requests = new AsyncLocalStorage<{ jar: RequestCookies; refresh: Map<string, "page" | "layout" | undefined>; cache?: CacheStatus }>();

export function recordCacheStatus(cache: CacheStatus) {
  const context = requests.getStore();
  if (context) context.cache = cache;
}

export function requestCacheStatus() {
  return requests.getStore()?.cache;
}

export function withSession<T>(header: string, run: () => T) {
  const context = { jar: new RequestCookies(header), refresh: new Map<string, "page" | "layout" | undefined>() };
  return requests.run(context, () => run());
}

function currentRequest() {
  const request = requests.getStore();
  if (!request) throw new Error("Missing AFTR request context.");
  return request;
}

export function cookies() {
  return currentRequest().jar;
}

export function actionEffects() {
  const { jar, refresh } = currentRequest();
  return { cookies: jar.changes, refresh: [...refresh] };
}

export class ActionRedirect extends Error {
  constructor(readonly location: string) { super("AFTR action redirect"); }
}

export function redirect(location: string): never {
  throw new ActionRedirect(location);
}

export function revalidatePath(path: string, scope?: "page" | "layout") {
  currentRequest().refresh.set(path, scope);
}
