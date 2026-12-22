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
exports.AuthController = void 0;
const common_1 = require("@nestjs/common");
const internal_request_guard_1 = require("../common/guards/internal-request.guard");
const internal_requests_1 = require("../common/http/internal-requests");
const customer_session_service_1 = require("./customer-session.service");
const customer_auth_service_1 = require("./customer-auth.service");
const organizer_auth_service_1 = require("./organizer-auth.service");
let AuthController = class AuthController {
    organizer;
    constructor(organizer) {
        this.organizer = organizer;
    }
    getOrganizerSession(request, response) {
        return (0, internal_requests_1.readInternal)(request, response, () => this.organizer.getSession());
    }
    getCustomerSession(request, response) {
        return (0, internal_requests_1.readInternal)(request, response, customer_session_service_1.getCustomerSession);
    }
    signInOrganizer(request) {
        return (0, internal_requests_1.submitInternal)(request, ({ form }) => {
            const ip = (0, internal_request_guard_1.requestIp)(request);
            (0, internal_request_guard_1.limitRequests)(`organizer-sign-in:${ip}`, 5, 60_000);
            (0, internal_request_guard_1.limitRequests)("organizer-sign-in", 50, 60_000);
            return this.organizer.signIn(form);
        });
    }
    signOutOrganizer(request) {
        return (0, internal_requests_1.submitInternal)(request, () => this.organizer.signOut());
    }
    signInCustomer(request) {
        return (0, internal_requests_1.submitInternal)(request, ({ form, previous }) => {
            const verify = form.get("intent") === "verify";
            (0, internal_request_guard_1.limitRequests)(`otp:${(0, internal_request_guard_1.requestIp)(request)}:${verify}`, verify ? 20 : 6, 60_000);
            return (0, customer_auth_service_1.signInCustomer)(previous, form);
        });
    }
    signOutCustomer(request) {
        return (0, internal_requests_1.submitInternal)(request, customer_auth_service_1.signOutCustomer);
    }
};
exports.AuthController = AuthController;
__decorate([
    (0, common_1.Get)("read/admin-session"),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], AuthController.prototype, "getOrganizerSession", null);
__decorate([
    (0, common_1.Get)("read/customer-session"),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], AuthController.prototype, "getCustomerSession", null);
__decorate([
    (0, common_1.Post)("actions/organizer-sign-in"),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], AuthController.prototype, "signInOrganizer", null);
__decorate([
    (0, common_1.Post)("actions/organizer-sign-out"),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], AuthController.prototype, "signOutOrganizer", null);
__decorate([
    (0, common_1.Post)("actions/customer-sign-in"),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], AuthController.prototype, "signInCustomer", null);
__decorate([
    (0, common_1.Post)("actions/customer-sign-out"),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], AuthController.prototype, "signOutCustomer", null);
exports.AuthController = AuthController = __decorate([
    (0, common_1.Controller)("internal"),
    __param(0, (0, common_1.Inject)(organizer_auth_service_1.OrganizerAuthService)),
    __metadata("design:paramtypes", [organizer_auth_service_1.OrganizerAuthService])
], AuthController);
//# sourceMappingURL=auth.controller.js.map