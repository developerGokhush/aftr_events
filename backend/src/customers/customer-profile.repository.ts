import { aftrDb } from "../database/database";

import type { CustomerProfile } from "@/shared/contracts/aftr-api";

export function getCustomerProfile(id: string) {
  return aftrDb().from("aftr_customers").select("email,display_name,contact_phone,created_at,verified_at,last_sign_in_at")
    .eq("id", id).maybeSingle<CustomerProfile>();
}
