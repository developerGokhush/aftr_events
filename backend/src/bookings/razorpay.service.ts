export function paymentCredentials() {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  return keyId && keySecret ? { keyId, keySecret } : null;
}

export async function razorpayRequest<T>(path: string, credentials: NonNullable<ReturnType<typeof paymentCredentials>>, body?: object) {
  const authorization = Buffer.from(`${credentials.keyId}:${credentials.keySecret}`).toString("base64");
  const response = await fetch(`https://api.razorpay.com/v1/${path}`, {
    method: body ? "POST" : "GET",
    headers: { Authorization: `Basic ${authorization}`, ...(body && { "Content-Type": "application/json" }) },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(7_000),
  });
  if (!response.ok) throw new Error(`Razorpay responded with HTTP ${response.status}.`);
  return await response.json() as T;
}
