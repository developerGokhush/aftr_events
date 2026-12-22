import { Controller, Get, ServiceUnavailableException } from "@nestjs/common";
import { aftrDb } from "../database/database";

@Controller("internal")
export class HealthController {
  @Get("health")
  async health() {
    const { error } = await aftrDb().from("aftr_site_settings").select("id", { head: true, count: "exact" });
    if (error) throw new ServiceUnavailableException("Database unavailable.");
    return { status: "ok" };
  }
}
