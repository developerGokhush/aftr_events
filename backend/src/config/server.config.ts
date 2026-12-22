import { requireSecret } from "../common/guards/internal-request.guard";
import { allowedOriginsConfig } from "./origin.config";

export function serverConfig() {
  requireSecret("AFTR_INTERNAL_SECRET");
  const allowedOrigins = allowedOriginsConfig();

  const defaultPort = process.env.NODE_ENV === "production" ? 3200 : 5010;
  const port = Number(process.env.AFTR_BACKEND_PORT ?? defaultPort);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Set a valid AFTR_BACKEND_PORT.");

  const prefix = process.env.AFTR_API_PREFIX;
  if (prefix && prefix !== "dev" && prefix !== "prod") throw new Error("Set AFTR_API_PREFIX to dev or prod.");
  return { port, prefix, allowedOrigins };
}
