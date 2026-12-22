"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getCheckoutQuote = getCheckoutQuote;
const checkout_pricing_service_1 = require("./checkout-pricing.service");
const customer_session_service_1 = require("../auth/customer-session.service");
async function getCheckoutQuote(request) {
    try {
        const body = await request.json();
        if (body?.coupon) {
            const { customer, unavailable } = await (0, customer_session_service_1.getCustomerSession)();
            if (unavailable)
                return Response.json({ error: "We couldn’t check your sign-in status." }, { status: 503 });
            if (!customer)
                return Response.json({ error: "Verify your email to apply a coupon." }, { status: 401 });
        }
        const result = await (0, checkout_pricing_service_1.quoteCheckout)(body ?? {});
        return result.quote ? Response.json(result.quote) : Response.json({ error: result.error }, { status: result.status });
    }
    catch (error) {
        console.error("AFTR checkout quote:", error);
        return Response.json({ error: "We couldn’t check these tickets. Try again." }, { status: 500 });
    }
}
//# sourceMappingURL=checkout-quote.service.js.map