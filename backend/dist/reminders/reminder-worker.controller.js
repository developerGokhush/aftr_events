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
exports.ReminderWorkerController = void 0;
const common_1 = require("@nestjs/common");
const internal_request_guard_1 = require("../common/guards/internal-request.guard");
const forwarded_request_1 = require("../common/http/forwarded-request");
const reminder_worker_service_1 = require("./reminder-worker.service");
let ReminderWorkerController = class ReminderWorkerController {
    async reminders(request, response) {
        await (0, forwarded_request_1.sendResponse)(response, await (0, reminder_worker_service_1.runReminderWorker)((0, forwarded_request_1.forwardedRequest)(request)));
    }
};
exports.ReminderWorkerController = ReminderWorkerController;
__decorate([
    (0, common_1.Get)("reminders"),
    (0, internal_request_guard_1.AuthenticateWithWorkerKey)(),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], ReminderWorkerController.prototype, "reminders", null);
exports.ReminderWorkerController = ReminderWorkerController = __decorate([
    (0, common_1.Controller)("internal/worker")
], ReminderWorkerController);
//# sourceMappingURL=reminder-worker.controller.js.map