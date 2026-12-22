"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.OrganizerAuthService = void 0;
const common_1 = require("@nestjs/common");
const request_context_1 = require("../common/http/request-context");
const organizer_session_service_1 = require("./organizer-session.service");
let OrganizerAuthService = class OrganizerAuthService {
    async getSession() {
        return { active: await (0, organizer_session_service_1.isAdmin)(), configured: (0, organizer_session_service_1.adminConfigured)() };
    }
    async signIn(form) {
        const password = form.get("password");
        if (typeof password !== "string" || !await (0, organizer_session_service_1.startAdminSession)(password))
            return { error: "The organizer password is incorrect." };
        (0, request_context_1.redirect)("/admin");
    }
    async signOut() {
        await (0, organizer_session_service_1.endAdminSession)();
        (0, request_context_1.redirect)("/admin");
    }
};
exports.OrganizerAuthService = OrganizerAuthService;
exports.OrganizerAuthService = OrganizerAuthService = __decorate([
    (0, common_1.Injectable)()
], OrganizerAuthService);
//# sourceMappingURL=organizer-auth.service.js.map