import { quoteCheckout } from "./checkout-pricing.service";
import { getCustomerSession } from "../auth/customer-session.service";

export async function getCheckoutQuote(request: Request) {
  try {
    const body = await request.json();
    if (body?.coupon) {
      const { customer, unavailable } = await getCustomerSession();
      if (unavailable) return Response.json({ error: "We couldn’t check your sign-in status." }, { status: 503 });
      if (!customer) return Response.json({ error: "Verify your email to apply a coupon." }, { status: 401 });
    }
    const result = await quoteCheckout(body ?? {});
    return result.quote ? Response.json(result.quote) : Response.json({ error: result.error }, { status: result.status });
  } catch (error) {
    console.error("AFTR checkout quote:", error);
    return Response.json({ error: "We couldn’t check these tickets. Try again." }, { status: 500 });
  }
}
