import { NextResponse } from "next/server";
import { quoteCheckout } from "@/lib/checkout-quote";
import { getCustomerSession } from "@/lib/customer-auth";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    if (body?.coupon) {
      const { customer, unavailable } = await getCustomerSession();
      if (unavailable) return NextResponse.json({ error: "We couldn’t check your sign-in status." }, { status: 503 });
      if (!customer) return NextResponse.json({ error: "Verify your email to apply a coupon." }, { status: 401 });
    }
    const result = await quoteCheckout(body ?? {});
    return result.quote ? NextResponse.json(result.quote) : NextResponse.json({ error: result.error }, { status: result.status });
  } catch (error) {
    console.error("AFTR checkout quote:", error);
    return NextResponse.json({ error: "We couldn’t check these tickets. Try again." }, { status: 500 });
  }
}
