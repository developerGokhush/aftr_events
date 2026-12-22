"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.BookingsController = void 0;
const common_1 = require("@nestjs/common");
const internal_requests_1 = require("../common/http/internal-requests");
const bookings_service_1 = require("./bookings.service");
const checkout_session_service_1 = require("./checkout-session.service");
const checkout_quote_service_1 = require("./checkout-quote.service");
const create_order_service_1 = require("./create-order.service");
const confirm_booking_service_1 = require("./confirm-booking.service");
const booking_options_service_1 = require("./booking-options.service");
const ticket_scanner_service_1 = require("./ticket-scanner.service");
const booking_pass_service_1 = require("./booking-pass.service");
const razorpay_webhook_service_1 = require("./razorpay-webhook.service");
const checkout_cart_service_1 = require("./checkout-cart.service");
let BookingsController = class BookingsController {
    service;
    constructor(service) {
        this.service = service;
    }
    listOrganizerBookings(request, response) {
        return (0, internal_requests_1.readInternal)(request, response, params => this.service.listOrganizerBookings(params), "organizer");
    }
    getAmountCollected(request, response) {
        return (0, internal_requests_1.readInternal)(request, response, params => this.service.getAmountCollected(params), "organizer");
    }
    changeCheckoutEmail(request) {
        return (0, internal_requests_1.submitInternal)(request, ({ args }) => (0, checkout_session_service_1.changeCheckoutEmail)(args[0] ?? ""));
    }
    getCheckoutQuote(request, response) {
        return (0, internal_requests_1.forwardInternal)(request, response, checkout_quote_service_1.getCheckoutQuote);
    }
    loadCheckoutCart(request, response) {
        return (0, internal_requests_1.readInternal)(request, response, checkout_cart_service_1.readCheckoutCart);
    }
    saveCheckoutCart(request, response) {
        return (0, internal_requests_1.forwardInternal)(request, response, checkout_cart_service_1.changeCheckoutCart);
    }
    createOrder(request, response) {
        return (0, internal_requests_1.forwardInternal)(request, response, create_order_service_1.createOrder);
    }
    confirmBooking(request, response) {
        return (0, internal_requests_1.forwardInternal)(request, response, confirm_booking_service_1.confirmBooking);
    }
    razorpayWebhook(request, response) {
        return (0, internal_requests_1.forwardInternal)(request, response, razorpay_webhook_service_1.receiveRazorpayWebhook, { paymentWebhook: true });
    }
    getBookingOptions(request, response) {
        return (0, internal_requests_1.forwardInternal)(request, response, booking_options_service_1.getBookingOptions);
    }
    scanTicket(request, response) {
        return (0, internal_requests_1.forwardInternal)(request, response, ticket_scanner_service_1.scanTicket);
    }
    getBookingPass(request, response) {
        return (0, internal_requests_1.forwardInternal)(request, response, forwarded => (0, booking_pass_service_1.getBookingPass)(new URL(forwarded.url).searchParams.get("id") ?? ""));
    }
};
exports.BookingsController = BookingsController;
__decorate([
    (0, common_1.Get)("read/organizer-bookings"),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], BookingsController.prototype, "listOrganizerBookings", null);
__decorate([
    (0, common_1.Get)("read/organizer-collected"),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], BookingsController.prototype, "getAmountCollected", null);
__decorate([
    (0, common_1.Post)("actions/change-checkout-email"),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], BookingsController.prototype, "changeCheckoutEmail", null);
__decorate([
    (0, common_1.Post)("http/checkout-quote"),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], BookingsController.prototype, "getCheckoutQuote", null);
__decorate([
    (0, common_1.Get)("read/checkout-cart"),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], BookingsController.prototype, "loadCheckoutCart", null);
__decorate([
    (0, common_1.Post)("http/checkout-cart"),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], BookingsController.prototype, "saveCheckoutCart", null);
__decorate([
    (0, common_1.Post)("http/create-order"),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], BookingsController.prototype, "createOrder", null);
__decorate([
    (0, common_1.Post)("http/confirm-booking"),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], BookingsController.prototype, "confirmBooking", null);
__decorate([
    (0, common_1.Post)("http/razorpay-webhook"),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], BookingsController.prototype, "razorpayWebhook", null);
__decorate([
    (0, common_1.Get)("http/organizer-options"),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], BookingsController.prototype, "getBookingOptions", null);
__decorate([
    (0, common_1.Post)("http/scan-ticket"),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], BookingsController.prototype, "scanTicket", null);
__decorate([
    (0, common_1.Get)("http/booking-pass"),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], BookingsController.prototype, "getBookingPass", null);
exports.BookingsController = BookingsController = __decorate([
    (0, common_1.Controller)("internal"),
    __param(0, (0, common_1.Inject)(bookings_service_1.BookingsService)),
    __metadata("design:paramtypes", [bookings_service_1.BookingsService])
], BookingsController);
//# sourceMappingURL=bookings.controller.js.map