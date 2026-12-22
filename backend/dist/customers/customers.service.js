"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.CustomersService = void 0;
const customer_profile_repository_1 = require("./customer-profile.repository");
const aftr_dining_1 = require("../shared/aftr-dining");
const customer_session_service_1 = require("../auth/customer-session.service");
const common_1 = require("@nestjs/common");
const database_1 = require("../database/database");
const query_params_1 = require("../common/http/query-params");
async function verifiedCustomer() {
    const user = await (0, customer_session_service_1.getVerifiedCustomer)();
    if (!user)
        throw new common_1.UnauthorizedException("Sign in to view your account.");
    return user;
}
let CustomersService = class CustomersService {
    async getProfile() {
        return (0, customer_profile_repository_1.getCustomerProfile)((await verifiedCustomer()).id);
    }
    async getAccount() {
        const { id } = await verifiedCustomer();
        const db = (0, database_1.aftrDb)();
        return Promise.all([
            (0, customer_profile_repository_1.getCustomerProfile)(id),
            db.rpc("aftr_admin_customers", { search_text: null, target_id: id }).select("booking_count,offer_count")
                .maybeSingle(),
            db.from("aftr_dining_reservations").select("id", { head: true, count: "exact" }).eq("customer_id", id),
            db.from("aftr_customer_sessions").select("customer_id", { head: true, count: "exact" }).eq("customer_id", id)
                .gt("expires_at", new Date().toISOString()),
        ]);
    }
    async listPasses(params) {
        const { id } = await verifiedCustomer();
        const view = params.get("view");
        const page = (0, query_params_1.pageOf)(params);
        const db = (0, database_1.aftrDb)();
        const query = view === "dining" ? db.from("aftr_dining_reservations").select(aftr_dining_1.diningColumns).eq("customer_id", id) :
            view === "offers" ? db.from("aftr_offer_claims").select("id,created_at,offer_title,cafe_title,redeemed_at").eq("customer_id", id) :
                db.rpc("aftr_account_bookings", { target_id: id });
        return query.order("created_at", query_params_1.newestFirst).order("id").range((page - 1) * 24, page * 24);
    }
    async listOrganizerCustomers(params) {
        const page = (0, query_params_1.pageOf)(params);
        const search = (params.get("q") ?? "").trim().slice(0, 254).toLowerCase();
        try {
            const { rows } = await (0, database_1.postgresPool)().query(`
        WITH visible AS (
          SELECT id, email, verified_at, created_at, last_sign_in_at FROM aftr_customers
          WHERE $1 = '' OR strpos(email, $1) > 0
          ORDER BY created_at DESC, id LIMIT 31 OFFSET $2
        ), bookings AS (
          SELECT customer.id, count(*)::integer AS total
          FROM visible customer JOIN bookings booking ON lower(btrim(booking.user_email)) = customer.email
          WHERE customer.verified_at IS NOT NULL GROUP BY customer.id
        ), offers AS (
          SELECT customer.id, count(*)::integer AS total
          FROM visible customer JOIN aftr_offer_claims offer ON offer.customer_id = customer.id GROUP BY customer.id
        )
        SELECT visible.*, coalesce(bookings.total,0) AS booking_count, coalesce(offers.total,0) AS offer_count
        FROM visible LEFT JOIN bookings USING (id) LEFT JOIN offers USING (id)
        ORDER BY created_at DESC, id
      `, [search, (page - 1) * 30]);
            return { data: rows, count: null, error: null };
        }
        catch (error) {
            return { data: null, count: null, error: { code: error.code ?? "AFTR_DB" } };
        }
    }
    async getOrganizerCustomer(params) {
        const id = (0, query_params_1.idOf)(params);
        const page = (0, query_params_1.pageOf)(params);
        const db = (0, database_1.aftrDb)();
        const query = params.get("view") === "offers"
            ? db.from("aftr_offer_claims").select("id,offer_title,cafe_title,created_at,redeemed_at").eq("customer_id", id)
            : db.rpc("aftr_account_bookings", { target_id: id });
        return Promise.all([
            db.rpc("aftr_admin_customers", { search_text: null, target_id: id }).maybeSingle(),
            query.order("created_at", query_params_1.newestFirst).order("id").range((page - 1) * 30, page * 30),
        ]);
    }
};
exports.CustomersService = CustomersService;
exports.CustomersService = CustomersService = __decorate([
    (0, common_1.Injectable)()
], CustomersService);
//# sourceMappingURL=customers.service.js.map