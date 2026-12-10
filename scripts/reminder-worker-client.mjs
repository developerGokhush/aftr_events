export class WorkerConfigurationError extends Error {}

export function workerEndpoint(origin) {
  let url;
  try { url = new URL(origin); } catch { throw new WorkerConfigurationError("Set REMINDER_APP_URL to the running app URL, for example http://localhost:3001 for local testing."); }
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || url.search || url.hash || url.pathname !== "/") {
    throw new WorkerConfigurationError("REMINDER_APP_URL must be an HTTP(S) site origin without credentials, a path, query, or fragment.");
  }
  return new URL("/api/reminders/process", url);
}

export async function processReminders(endpoint, secret) {
  const response = await fetch(endpoint, {
    headers: { Authorization: `Bearer ${secret}`, Accept: "application/json" },
    redirect: "manual",
    signal: AbortSignal.timeout(55000),
  });
  if (response.status >= 300 && response.status < 400) throw new WorkerConfigurationError(`HTTP ${response.status} from ${endpoint}: the endpoint redirects. Check REMINDER_APP_URL and hosting access protection. The worker will not forward its secret to a redirect.`);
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
