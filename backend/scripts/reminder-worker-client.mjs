export class WorkerConfigurationError extends Error {}

export function workerEndpoint(origin) {
  let url;
  try { url = new URL(origin); } catch { throw new WorkerConfigurationError("Set AFTR_BACKEND_URL to the private NestJS origin, for example http://127.0.0.1:3200."); }
  if (url.protocol !== "http:" || url.hostname !== "127.0.0.1" || !url.port || url.username || url.password || url.search || url.hash || !/^\/(?:dev\/?|prod\/?)?$/.test(url.pathname)) {
    throw new WorkerConfigurationError("AFTR_BACKEND_URL must be a loopback HTTP origin with a port.");
  }
  return new URL(url.pathname.replace(/\/$/, "") + "/internal/worker/reminders", url.origin);
}

export async function processReminders(endpoint, secret) {
  const response = await fetch(endpoint, {
    headers: { Authorization: `Bearer ${secret}`, Accept: "application/json" },
    redirect: "manual",
    signal: AbortSignal.timeout(55000),
  });
  if (response.status >= 300 && response.status < 400) throw new WorkerConfigurationError(`HTTP ${response.status} from ${endpoint}: the endpoint redirects. Check AFTR_BACKEND_URL. The worker will not forward its secret to a redirect.`);
  if (response.status === 404) throw new WorkerConfigurationError(`HTTP 404 from ${endpoint}: reminder API not found. Start the local app and use its localhost URL, or deploy the reminder code before using the production URL.`);
  if (!response.headers.get("content-type")?.toLowerCase().includes("application/json")) {
    throw new Error(`HTTP ${response.status} from ${endpoint}: expected JSON, received ${response.headers.get("content-type") || "an unknown content type"}. Check the app URL, deployment, and hosting error logs.`);
  }
  let result;
  try { result = await response.json(); }
  catch { throw new Error(`HTTP ${response.status} from ${endpoint}: the server returned invalid JSON. Check the hosting logs.`); }
  if (!response.ok) {
    const message = `HTTP ${response.status} from ${endpoint}: ${typeof result?.error === "string" ? result.error : "Worker request failed."}`;
    if ([401, 403].includes(response.status)) throw new WorkerConfigurationError(message);
    throw new Error(message);
  }
  if (!Number.isInteger(result?.processed) || result.processed < 0) throw new Error(`HTTP ${response.status} from ${endpoint}: unexpected response; expected a reminder processed count.`);
  return result.processed;
}
