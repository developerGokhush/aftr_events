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
exports.DiningController = void 0;
const common_1 = require("@nestjs/common");
const internal_requests_1 = require("../common/http/internal-requests");
const dining_service_1 = require("./dining.service");
const reservations_service_1 = require("./reservations.service");
const organizer_dining_service_1 = require("./organizer-dining.service");
let DiningController = class DiningController {
    service;
    constructor(service) {
        this.service = service;
    }
    listOrganizerReservations(request, response) {
        return (0, internal_requests_1.readInternal)(request, response, params => this.service.listOrganizerReservations(params), "organizer");
    }
    requestDining(request) {
        return (0, internal_requests_1.submitInternal)(request, ({ form }) => (0, reservations_service_1.requestDining)(form));
    }
    manageDiningPayment(request) {
        return (0, internal_requests_1.submitInternal)(request, ({ form }) => (0, reservations_service_1.manageDiningPayment)(form));
    }
    decideDining(request) {
        return (0, internal_requests_1.submitInternal)(request, ({ form }) => (0, organizer_dining_service_1.decideDining)(form), "organizer");
    }
};
exports.DiningController = DiningController;
__decorate([
    (0, common_1.Get)("read/organizer-dining"),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], DiningController.prototype, "listOrganizerReservations", null);
__decorate([
    (0, common_1.Post)("actions/request-dining"),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], DiningController.prototype, "requestDining", null);
__decorate([
    (0, common_1.Post)("actions/manage-dining-payment"),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], DiningController.prototype, "manageDiningPayment", null);
__decorate([
    (0, common_1.Post)("actions/decide-dining"),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], DiningController.prototype, "decideDining", null);
exports.DiningController = DiningController = __decorate([
    (0, common_1.Controller)("internal"),
    __param(0, (0, common_1.Inject)(dining_service_1.DiningService)),
    __metadata("design:paramtypes", [dining_service_1.DiningService])
], DiningController);
//# sourceMappingURL=dining.controller.js.map