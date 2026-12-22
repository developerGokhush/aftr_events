import { getCustomerProfile } from "./customer-profile.repository";
import { diningColumns } from "@/shared/aftr-dining";
import { getVerifiedCustomer } from "../auth/customer-session.service";
import { Injectable, UnauthorizedException } from "@nestjs/common";
import { aftrDb, postgresPool } from "../database/database";
import { idOf, pageOf, newestFirst } from "../common/http/query-params";
import type { AftrReadResponses } from "@/shared/contracts/aftr-api";

async function verifiedCustomer() {
  const user = await getVerifiedCustomer();
  if (!user) throw new UnauthorizedException("Sign in to view your account.");
  return user;
}

@Injectable()
export class CustomersService {
  async getProfile() {
    return getCustomerProfile((await verifiedCustomer()).id);
  }

  async getAccount() {
    const { id } = await verifiedCustomer();
    const db = aftrDb();
    return Promise.all([
      getCustomerProfile(id),
      db.rpc("aftr_admin_customers", { search_text: null, target_id: id }).select("booking_count,offer_count")
        .maybeSingle<{ booking_count: number; offer_count: number }>(),
      db.from("aftr_dining_reservations").select("id", { head: true, count: "exact" }).eq("customer_id", id),
      db.from("aftr_customer_sessions").select("customer_id", { head: true, count: "exact" }).eq("customer_id", id)
        .gt("expires_at", new Date().toISOString()),
    ] as const);
  }

  async listPasses(params: URLSearchParams) {
    const { id } = await verifiedCustomer();
    const view = params.get("view");
    const page = pageOf(params);
    const db = aftrDb();
    const query = view === "dining" ? db.from("aftr_dining_reservations").select(diningColumns).eq("customer_id", id) :
      view === "offers" ? db.from("aftr_offer_claims").select("id,created_at,offer_title,cafe_title,redeemed_at").eq("customer_id", id) :
      db.rpc("aftr_account_bookings", { target_id: id });
    return query.order("created_at", newestFirst).order("id").range((page - 1) * 24, page * 24);
  }

  async listOrganizerCustomers(params: URLSearchParams): Promise<AftrReadResponses["organizer-customers"]> {
    const page = pageOf(params);
    const search = (params.get("q") ?? "").trim().slice(0, 254).toLowerCase();
    try {
      const { rows } = await postgresPool().query<NonNullable<AftrReadResponses["organizer-customers"]["data"]>[number]>(`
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
    } catch (error) {
      return { data: null, count: null, error: { code: (error as NodeJS.ErrnoException).code ?? "AFTR_DB" } };
    }
  }

  async getOrganizerCustomer(params: URLSearchParams) {
    const id = idOf(params);
    const page = pageOf(params);
    const db = aftrDb();
    const query = params.get("view") === "offers"
      ? db.from("aftr_offer_claims").select("id,offer_title,cafe_title,created_at,redeemed_at").eq("customer_id", id)
      : db.rpc("aftr_account_bookings", { target_id: id });
    return Promise.all([
      db.rpc("aftr_admin_customers", { search_text: null, target_id: id }).maybeSingle<{
        id: string; email: string; created_at: string; verified_at: string | null; last_sign_in_at: string | null;
        booking_count: number; offer_count: number;
      }>(),
      query.order("created_at", newestFirst).order("id").range((page - 1) * 30, page * 30),
    ] as const);
  }
}
