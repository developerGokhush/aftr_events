import { Injectable } from "@nestjs/common";
import { redirect } from "../common/http/request-context";
import { adminConfigured, endAdminSession, isAdmin, startAdminSession } from "./organizer-session.service";
import type { FormResult } from "@/shared/aftr-forms";

@Injectable()
export class OrganizerAuthService {
  async getSession() {
    return { active: await isAdmin(), configured: adminConfigured() };
  }

  async signIn(form: FormData): Promise<FormResult> {
    const password = form.get("password");
    if (typeof password !== "string" || !await startAdminSession(password)) return { error: "The organizer password is incorrect." };
    redirect("/admin");
  }

  async signOut() {
    await endAdminSession();
    redirect("/admin");
  }
}
