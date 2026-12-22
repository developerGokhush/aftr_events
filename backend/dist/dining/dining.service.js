"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.DiningService = void 0;
const common_1 = require("@nestjs/common");
const aftr_dining_1 = require("../shared/aftr-dining");
const database_1 = require("../database/database");
const query_params_1 = require("../common/http/query-params");
let DiningService = class DiningService {
    async listOrganizerReservations(params) {
        const page = (0, query_params_1.pageOf)(params);
        const status = Object.keys(aftr_dining_1.diningStatusLabel).find(value => value === params.get("status"));
        const query = (0, database_1.aftrDb)().from("aftr_dining_reservations").select(`${aftr_dining_1.diningColumns},customer_email`)
            .order("created_at", query_params_1.newestFirst).order("id").range((page - 1) * 30, page * 30);
        if (status)
            query.eq("status", status);
        if (params.has("cafe"))
            query.eq("cafe_id", (0, query_params_1.idOf)(params, "cafe"));
        return query.overrideTypes();
    }
};
exports.DiningService = DiningService;
exports.DiningService = DiningService = __decorate([
    (0, common_1.Injectable)()
], DiningService);
//# sourceMappingURL=dining.service.js.map