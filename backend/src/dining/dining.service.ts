import { Injectable } from "@nestjs/common";
import { diningColumns, diningStatusLabel, type DiningReservation } from "@/shared/aftr-dining";
import { aftrDb } from "../database/database";
import { idOf, pageOf, newestFirst } from "../common/http/query-params";

@Injectable()
export class DiningService {
  async listOrganizerReservations(params: URLSearchParams) {
    const page = pageOf(params);
    const status = Object.keys(diningStatusLabel).find(value => value === params.get("status"));
    const query = aftrDb().from("aftr_dining_reservations").select(`${diningColumns},customer_email`)
      .order("created_at", newestFirst).order("id").range((page - 1) * 30, page * 30);
    if (status) query.eq("status", status);
    if (params.has("cafe")) query.eq("cafe_id", idOf(params, "cafe"));
    return query.overrideTypes<(DiningReservation & { customer_email: string })[], { merge: false }>();
  }
}
