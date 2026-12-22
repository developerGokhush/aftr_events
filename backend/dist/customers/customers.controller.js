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
exports.CustomersController = void 0;
const common_1 = require("@nestjs/common");
const internal_requests_1 = require("../common/http/internal-requests");
const customers_service_1 = require("./customers.service");
const customer_profile_service_1 = require("./customer-profile.service");
const customer_export_service_1 = require("./customer-export.service");
let CustomersController = class CustomersController {
    service;
    constructor(service) {
        this.service = service;
    }
    getProfile(request, response) {
        return (0, internal_requests_1.readInternal)(request, response, () => this.service.getProfile());
    }
    getAccount(request, response) {
        return (0, internal_requests_1.readInternal)(request, response, () => this.service.getAccount());
    }
    listPasses(request, response) {
        return (0, internal_requests_1.readInternal)(request, response, params => this.service.listPasses(params));
    }
    listOrganizerCustomers(request, response) {
        return (0, internal_requests_1.readInternal)(request, response, params => this.service.listOrganizerCustomers(params), "organizer");
    }
    getOrganizerCustomer(request, response) {
        return (0, internal_requests_1.readInternal)(request, response, params => this.service.getOrganizerCustomer(params), "organizer");
    }
    saveProfile(request) {
        return (0, internal_requests_1.submitInternal)(request, ({ form }) => (0, customer_profile_service_1.saveProfile)(form));
    }
    saveCheckoutProfile(request) {
        return (0, internal_requests_1.submitInternal)(request, ({ form, args }) => (0, customer_profile_service_1.saveCheckoutProfile)(form, args[0]));
    }
    signOutEverywhere(request) {
        return (0, internal_requests_1.submitInternal)(request, customer_profile_service_1.signOutEverywhere);
    }
    unsubscribeNewsletter(request) {
        return (0, internal_requests_1.submitInternal)(request, customer_profile_service_1.unsubscribeNewsletter);
    }
    downloadAccountData(request, response) {
        return (0, internal_requests_1.forwardInternal)(request, response, customer_export_service_1.downloadAccountData);
    }
};
exports.CustomersController = CustomersController;
__decorate([
    (0, common_1.Get)("read/profile"),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], CustomersController.prototype, "getProfile", null);
__decorate([
    (0, common_1.Get)("read/account"),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], CustomersController.prototype, "getAccount", null);
__decorate([
    (0, common_1.Get)("read/passes"),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], CustomersController.prototype, "listPasses", null);
__decorate([
    (0, common_1.Get)("read/organizer-customers"),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], CustomersController.prototype, "listOrganizerCustomers", null);
__decorate([
    (0, common_1.Get)("read/organizer-customer"),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], CustomersController.prototype, "getOrganizerCustomer", null);
__decorate([
    (0, common_1.Post)("actions/save-profile"),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], CustomersController.prototype, "saveProfile", null);
__decorate([
    (0, common_1.Post)("actions/save-checkout-profile"),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], CustomersController.prototype, "saveCheckoutProfile", null);
__decorate([
    (0, common_1.Post)("actions/customer-sign-out-everywhere"),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], CustomersController.prototype, "signOutEverywhere", null);
__decorate([
    (0, common_1.Post)("actions/unsubscribe-newsletter"),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], CustomersController.prototype, "unsubscribeNewsletter", null);
__decorate([
    (0, common_1.Get)("http/account-data"),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], CustomersController.prototype, "downloadAccountData", null);
exports.CustomersController = CustomersController = __decorate([
    (0, common_1.Controller)("internal"),
    __param(0, (0, common_1.Inject)(customers_service_1.CustomersService)),
    __metadata("design:paramtypes", [customers_service_1.CustomersService])
], CustomersController);
//# sourceMappingURL=customers.controller.js.map