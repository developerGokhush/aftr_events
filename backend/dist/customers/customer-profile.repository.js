"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getCustomerProfile = getCustomerProfile;
const database_1 = require("../database/database");
function getCustomerProfile(id) {
    return (0, database_1.aftrDb)().from("aftr_customers").select("email,display_name,contact_phone,created_at,verified_at,last_sign_in_at")
        .eq("id", id).maybeSingle();
}
//# sourceMappingURL=customer-profile.repository.js.map