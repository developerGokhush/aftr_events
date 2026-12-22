import { backendAction, readBody, sameOrigin } from "@/utils/api";

const headers = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow" };

export async function POST(request: Request) {
  if (!request.headers.has("origin") || !sameOrigin(request)) {
    return Response.json({ error: "Submit the code from the AFTR website." }, { status: 403, headers });
  }
  if (request.headers.get("content-type")?.split(";")[0] !== "application/x-www-form-urlencoded") {
    return Response.json({ error: "Invalid verification request." }, { status: 415, headers });
  }

  const body = await readBody(request, 2048).catch(() => null);
  if (!body) return Response.json({ error: "Invalid verification request." }, { status: 400, headers });
  const fields = new URLSearchParams(new TextDecoder().decode(body));
  const form = new FormData();
  for (const name of ["email", "challenge", "code"]) form.set(name, fields.get(name) ?? "");
  form.set("intent", "verify");
  // Commit the existing session cookie without a Server Action rerender removing the success state.
  form.set("inline", "true");
  const result = await backendAction("customer-sign-in", form);
  return Response.json(result.signedIn ? { signedIn: true } : { error: result.error }, { headers });
}
