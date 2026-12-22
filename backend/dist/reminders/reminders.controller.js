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
exports.RemindersController = void 0;
const common_1 = require("@nestjs/common");
const internal_requests_1 = require("../common/http/internal-requests");
const campaigns_service_1 = require("./campaigns.service");
const reminder_assets_service_1 = require("./reminder-assets.service");
let RemindersController = class RemindersController {
    listCampaigns(request, response) {
        return (0, internal_requests_1.forwardInternal)(request, response, campaigns_service_1.listCampaigns, { access: "organizer" });
    }
    queueCampaign(request, response) {
        return (0, internal_requests_1.forwardInternal)(request, response, campaigns_service_1.queueCampaign, { access: "organizer" });
    }
    uploadReminderAsset(request, response) {
        return (0, internal_requests_1.forwardInternal)(request, response, reminder_assets_service_1.uploadReminderAsset, { access: "organizer", contentType: "multipart/form-data" });
    }
};
exports.RemindersController = RemindersController;
__decorate([
    (0, common_1.Get)("http/reminders"),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], RemindersController.prototype, "listCampaigns", null);
__decorate([
    (0, common_1.Post)("http/reminders"),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], RemindersController.prototype, "queueCampaign", null);
__decorate([
    (0, common_1.Post)("http/reminder-assets"),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], RemindersController.prototype, "uploadReminderAsset", null);
exports.RemindersController = RemindersController = __decorate([
    (0, common_1.Controller)("internal")
], RemindersController);
//# sourceMappingURL=reminders.controller.js.map