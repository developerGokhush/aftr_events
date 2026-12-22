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
exports.ContentController = void 0;
const common_1 = require("@nestjs/common");
const internal_request_guard_1 = require("../common/guards/internal-request.guard");
const internal_requests_1 = require("../common/http/internal-requests");
const public_content_service_1 = require("./public-content.service");
const browse_locations_service_1 = require("./browse-locations.service");
const content_service_1 = require("./content.service");
const public_forms_service_1 = require("./public-forms.service");
const organizer_content_service_1 = require("./organizer-content.service");
let ContentController = class ContentController {
    service;
    constructor(service) {
        this.service = service;
    }
    getSite(request, response) {
        return (0, internal_requests_1.readInternal)(request, response, public_content_service_1.getSite);
    }
    getPublicContent(request, response) {
        return (0, internal_requests_1.readInternal)(request, response, params => this.service.getPublicContent(params));
    }
    getBrowseLocations(request, response) {
        return (0, internal_requests_1.readInternal)(request, response, browse_locations_service_1.getBrowseLocations);
    }
    getOfferPass(request, response) {
        return (0, internal_requests_1.readInternal)(request, response, params => this.service.getOfferPass(params));
    }
    listOrganizerContent(request, response) {
        return (0, internal_requests_1.readInternal)(request, response, params => this.service.listOrganizerContent(params), "organizer");
    }
    getOfferClaims(request, response) {
        return (0, internal_requests_1.readInternal)(request, response, () => this.service.getOfferClaims(), "organizer");
    }
    listEnquiries(request, response) {
        return (0, internal_requests_1.readInternal)(request, response, params => this.service.listEnquiries(params), "organizer");
    }
    submitEnquiry(request) {
        return (0, internal_requests_1.submitInternal)(request, ({ form }) => {
            (0, internal_request_guard_1.limitRequests)(`enquiry:${(0, internal_request_guard_1.requestIp)(request)}`, 8, 60_000);
            return (0, public_forms_service_1.submitEnquiry)(form);
        });
    }
    claimOffer(request) {
        return (0, internal_requests_1.submitInternal)(request, ({ form }) => (0, public_forms_service_1.claimOffer)(form));
    }
    saveOfferPass(request) {
        return (0, internal_requests_1.submitInternal)(request, ({ form }) => (0, public_forms_service_1.saveOfferPass)(form));
    }
    saveSite(request) {
        return (0, internal_requests_1.submitInternal)(request, ({ form }) => (0, organizer_content_service_1.saveSite)(form), "organizer");
    }
    saveContent(request) {
        return (0, internal_requests_1.submitInternal)(request, ({ form }) => (0, organizer_content_service_1.saveContent)(form), "organizer");
    }
    manageCafeListing(request) {
        return (0, internal_requests_1.submitInternal)(request, ({ form }) => (0, organizer_content_service_1.manageContentListing)(form, "cafe"), "organizer");
    }
    manageContentListing(request) {
        return (0, internal_requests_1.submitInternal)(request, ({ form }) => (0, organizer_content_service_1.manageContentListing)(form), "organizer");
    }
    reorderContent(request) {
        return (0, internal_requests_1.submitInternal)(request, ({ form }) => (0, organizer_content_service_1.reorderContent)(form), "organizer");
    }
    updateEnquiry(request) {
        return (0, internal_requests_1.submitInternal)(request, ({ form }) => (0, organizer_content_service_1.updateEnquiry)(form), "organizer");
    }
    redeemOffer(request) {
        return (0, internal_requests_1.submitInternal)(request, ({ form }) => (0, organizer_content_service_1.redeemOffer)(form), "organizer");
    }
};
exports.ContentController = ContentController;
__decorate([
    (0, common_1.Get)("read/site"),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], ContentController.prototype, "getSite", null);
__decorate([
    (0, common_1.Get)("read/content"),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], ContentController.prototype, "getPublicContent", null);
__decorate([
    (0, common_1.Get)("read/browse-locations"),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], ContentController.prototype, "getBrowseLocations", null);
__decorate([
    (0, common_1.Get)("read/offer-pass"),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], ContentController.prototype, "getOfferPass", null);
__decorate([
    (0, common_1.Get)("read/organizer-content"),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], ContentController.prototype, "listOrganizerContent", null);
__decorate([
    (0, common_1.Get)("read/organizer-claims"),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], ContentController.prototype, "getOfferClaims", null);
__decorate([
    (0, common_1.Get)("read/organizer-enquiries"),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], ContentController.prototype, "listEnquiries", null);
__decorate([
    (0, common_1.Post)("actions/submit-enquiry"),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], ContentController.prototype, "submitEnquiry", null);
__decorate([
    (0, common_1.Post)("actions/claim-offer"),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], ContentController.prototype, "claimOffer", null);
__decorate([
    (0, common_1.Post)("actions/save-offer"),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], ContentController.prototype, "saveOfferPass", null);
__decorate([
    (0, common_1.Post)("actions/save-site"),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], ContentController.prototype, "saveSite", null);
__decorate([
    (0, common_1.Post)("actions/save-content"),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], ContentController.prototype, "saveContent", null);
__decorate([
    (0, common_1.Post)("actions/manage-cafe-listing"),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], ContentController.prototype, "manageCafeListing", null);
__decorate([
    (0, common_1.Post)("actions/manage-content-listing"),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], ContentController.prototype, "manageContentListing", null);
__decorate([
    (0, common_1.Post)("actions/reorder-content"),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], ContentController.prototype, "reorderContent", null);
__decorate([
    (0, common_1.Post)("actions/update-enquiry"),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], ContentController.prototype, "updateEnquiry", null);
__decorate([
    (0, common_1.Post)("actions/redeem-offer"),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], ContentController.prototype, "redeemOffer", null);
exports.ContentController = ContentController = __decorate([
    (0, common_1.Controller)("internal"),
    __param(0, (0, common_1.Inject)(content_service_1.ContentService)),
    __metadata("design:paramtypes", [content_service_1.ContentService])
], ContentController);
//# sourceMappingURL=content.controller.js.map