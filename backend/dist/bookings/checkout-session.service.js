"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.changeCheckoutEmail = changeCheckoutEmail;
const request_context_1 = require("../common/http/request-context");
const aftr_model_1 = require("../shared/aftr-model");
const customer_session_service_1 = require("../auth/customer-session.service");
async function changeCheckoutEmail(eventId) {
    if (!aftr_model_1.uuidPattern.test(eventId))
        (0, request_context_1.redirect)("/events");
    await (0, customer_session_service_1.revokeCustomerSession)();
    (0, request_context_1.redirect)(`/events/${eventId}/checkout`);
}
//# sourceMappingURL=checkout-session.service.js.map