import { createHash, createHmac } from "node:crypto";

export const serviceHeaders = {
  timestamp: "x-aftr-time",
  nonce: "x-aftr-nonce",
  signature: "x-aftr-signature",
  ip: "x-aftr-client-ip",
} as const;

export function serviceSignature(secret: string, request: {
  method: string;
  path: string;
  timestamp: string;
  nonce: string;
  ip: string;
  cookie: string;
  authorization: string;
  contentType: string;
  body: Uint8Array;
}) {
  const digest = createHash("sha256").update(request.body).digest("hex");
  const envelope = JSON.stringify([
    "aftr-v1", request.method, request.path, request.timestamp, request.nonce, request.ip,
    request.cookie, request.authorization, request.contentType, digest,
  ]);
  return createHmac("sha256", secret).update(envelope).digest("hex");
}

export function aftrSessionCookie(name: string) {
  return name === "aftr-admin" || name === "aftr-customer-session" ||
    name === "aftr-customer" || name === "aftr-customer-code-verifier" || name.startsWith("aftr-customer.");
}
