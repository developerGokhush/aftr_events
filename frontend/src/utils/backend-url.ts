function isLoopbackOrigin(url: string) {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "http:" && ["localhost", "127.0.0.1"].includes(parsed.hostname);
  } catch {
    return false;
  }
}

export function selectBackendBaseUrl(env: NodeJS.ProcessEnv = process.env) {
  if (env.AFTR_BACKEND_URL) return env.AFTR_BACKEND_URL;
  if (env.NODE_ENV !== "production") return env.AFTR_BACKEND_URL_LOCAL ?? "http://localhost:5010";
  const publicOrigin = env.AFTR_PUBLIC_ORIGIN ?? "";
  if (publicOrigin === "https://dev.aftr.wtf") return env.AFTR_BACKEND_URL_DEV ?? "https://api.aftr.wtf/dev";
  if (publicOrigin && isLoopbackOrigin(publicOrigin)) return env.AFTR_BACKEND_URL_LOCAL ?? "http://localhost:3200";
  return env.AFTR_BACKEND_URL_PROD ?? "https://api.aftr.wtf/prod";
}

export function resolveBackendUrl(path: string, env: NodeJS.ProcessEnv = process.env) {
  const base = new URL(selectBackendBaseUrl(env));
  const local = base.protocol === "http:" && ["localhost", "127.0.0.1"].includes(base.hostname) && /^\/(?:dev\/?|prod\/?)?$/.test(base.pathname);
  const hosted = base.origin === "https://api.aftr.wtf" && /^\/(dev|prod)\/?$/.test(base.pathname);
  if ((!local && !hosted) || base.username || base.password || base.search || base.hash) {
    throw new Error("Invalid backend URL.");
  }
  return new URL(base.pathname.replace(/\/$/, "") + path, base.origin);
}
