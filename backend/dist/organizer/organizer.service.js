"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.OrganizerService = void 0;
const common_1 = require("@nestjs/common");
const database_1 = require("../database/database");
const query_params_1 = require("../common/http/query-params");
let OrganizerService = class OrganizerService {
    async getOrganizerOverview() {
        const db = (0, database_1.aftrDb)();
        return Promise.all([
            db.from("events").select("id,name,date,starts_on,created_at,venue,is_active,publication_status", { count: "exact" })
                .order("created_at", query_params_1.newestFirst).limit(6),
            db.from("bookings").select("id", { count: "exact", head: true }),
            db.from("scanned_tickets").select("id", { count: "exact", head: true }),
            db.from("aftr_enquiries").select("id", { count: "exact", head: true }).eq("status", "new").neq("kind", "Newsletter"),
        ]);
    }
};
exports.OrganizerService = OrganizerService;
exports.OrganizerService = OrganizerService = __decorate([
    (0, common_1.Injectable)()
], OrganizerService);
//# sourceMappingURL=organizer.service.js.map