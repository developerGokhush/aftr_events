// Run under a process supervisor, independently of the Next.js web process.
import { processReminders, workerEndpoint, WorkerConfigurationError } from "./reminder-worker-client.mjs";

const origin = process.env.AFTR_BACKEND_URL;
const secret = process.env.REMINDER_CRON_SECRET;
let endpoint;
try {
  endpoint = workerEndpoint(origin);
  if (!secret || secret.length < 24) throw new WorkerConfigurationError("Set REMINDER_CRON_SECRET (24+ characters), matching the NestJS server's secret.");
} catch (error) {
  console.error(error instanceof Error ? error.message : "Invalid worker configuration.");
  process.exit(1);
}
console.log(`Reminder worker connected to endpoint: ${endpoint}`);
let stopping = false;
process.on("SIGINT", () => { stopping = true; });
process.on("SIGTERM", () => { stopping = true; });
while (!stopping) {
  try {
    const processed = await processReminders(endpoint, secret);
    if (processed) console.log(`Processed ${processed} reminder deliveries.`);
  } catch (error) {
    console.error(error instanceof Error ? error.message : "Reminder worker failed.");
    if (error instanceof WorkerConfigurationError) { process.exitCode = 1; break; }
  }
  if (!stopping) await new Promise(resolve => setTimeout(resolve, 5000));
}
