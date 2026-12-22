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
exports.EventsController = void 0;
const common_1 = require("@nestjs/common");
const internal_requests_1 = require("../common/http/internal-requests");
const public_events_service_1 = require("./public-events.service");
const events_service_1 = require("./events.service");
const organizer_events_service_1 = require("./organizer-events.service");
const coupons_service_1 = require("./coupons.service");
let EventsController = class EventsController {
    service;
    constructor(service) {
        this.service = service;
    }
    getPublicEvents(request, response) {
        return (0, internal_requests_1.readInternal)(request, response, public_events_service_1.getPublicEvents);
    }
    getEventDetails(request, response) {
        return (0, internal_requests_1.readInternal)(request, response, params => this.service.getEventDetails(params));
    }
    listOrganizerEvents(request, response) {
        return (0, internal_requests_1.readInternal)(request, response, params => this.service.listOrganizerEvents(params), "organizer");
    }
    getOrganizerEvent(request, response) {
        return (0, internal_requests_1.readInternal)(request, response, params => this.service.getOrganizerEvent(params), "organizer");
    }
    previewEvent(request, response) {
        return (0, internal_requests_1.readInternal)(request, response, params => this.service.getEventDetails(params, true), "organizer");
    }
    saveEvent(request) {
        return (0, internal_requests_1.submitInternal)(request, ({ form }) => (0, organizer_events_service_1.saveEvent)(form), "organizer");
    }
    manageEventListing(request) {
        return (0, internal_requests_1.submitInternal)(request, ({ form }) => (0, organizer_events_service_1.manageEventListing)(form), "organizer");
    }
    saveCoupon(request) {
        return (0, internal_requests_1.submitInternal)(request, ({ form, args }) => (0, coupons_service_1.saveEventCoupon)(args[0] ?? "", args[1] ?? null, form), "organizer");
    }
};
exports.EventsController = EventsController;
__decorate([
    (0, common_1.Get)("read/events"),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], EventsController.prototype, "getPublicEvents", null);
__decorate([
    (0, common_1.Get)("read/event"),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], EventsController.prototype, "getEventDetails", null);
__decorate([
    (0, common_1.Get)("read/organizer-events"),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], EventsController.prototype, "listOrganizerEvents", null);
__decorate([
    (0, common_1.Get)("read/organizer-event"),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], EventsController.prototype, "getOrganizerEvent", null);
__decorate([
    (0, common_1.Get)("read/organizer-event-preview"),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], EventsController.prototype, "previewEvent", null);
__decorate([
    (0, common_1.Post)("actions/save-event"),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], EventsController.prototype, "saveEvent", null);
__decorate([
    (0, common_1.Post)("actions/manage-event-listing"),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], EventsController.prototype, "manageEventListing", null);
__decorate([
    (0, common_1.Post)("actions/save-coupon"),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], EventsController.prototype, "saveCoupon", null);
exports.EventsController = EventsController = __decorate([
    (0, common_1.Controller)("internal"),
    __param(0, (0, common_1.Inject)(events_service_1.EventsService)),
    __metadata("design:paramtypes", [events_service_1.EventsService])
], EventsController);
//# sourceMappingURL=events.controller.js.map