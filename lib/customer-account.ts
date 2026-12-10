import { aftrDb } from "./aftr-db";

export type CustomerProfile = {
  email: string;
  display_name: string | null;
  contact_phone: string | null;
  created_at: string;
  verified_at: string | null;
  last_sign_in_at: string | null;
};

export function getCustomerProfile(id: string) {
  return aftrDb().from("aftr_customers").select("email,display_name,contact_phone,created_at,verified_at,last_sign_in_at")
    .eq("id", id).maybeSingle<CustomerProfile>();
}
