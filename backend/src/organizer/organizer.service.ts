import { Injectable } from "@nestjs/common";
import { aftrDb } from "../database/database";
import { newestFirst } from "../common/http/query-params";

@Injectable()
export class OrganizerService {
  async getOrganizerOverview() {
    const db = aftrDb();
    return Promise.all([
      db.from("events").select("id,name,date,starts_on,created_at,venue,is_active,publication_status", { count: "exact" })
        .order("created_at", newestFirst).limit(6),
      db.from("bookings").select("id", { count: "exact", head: true }),
      db.from("scanned_tickets").select("id", { count: "exact", head: true }),
      db.from("aftr_enquiries").select("id", { count: "exact", head: true }).eq("status", "new").neq("kind", "Newsletter"),
    ] as const);
  }
}
