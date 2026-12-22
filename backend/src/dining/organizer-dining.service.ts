import { revalidatePath } from "../common/http/request-context";
import { isAdmin } from "../auth/organizer-session.service";
import { aftrDb } from "../database/database";
import { parseDiningAmount } from "@/shared/aftr-dining";
import { textField, uuidPattern } from "@/shared/aftr-model";
import type { FormResult } from "@/shared/aftr-forms";

export async function decideDining(form: FormData): Promise<FormResult> {
  if (!await isAdmin()) return { error: "Organizer sign-in required." };
  const id = textField(form, "reservation");
  const intent = textField(form, "intent");
  const amount = intent === "approve" ? parseDiningAmount(textField(form, "amount")) : 0;
  if (!uuidPattern.test(id) || (intent !== "approve" && intent !== "decline") || amount === null) {
    return { error: "Enter a valid amount in rupees, or leave it blank for no payment." };
  }
  const status = intent === "decline" ? "declined" : amount > 0 ? "payment_due" : "confirmed";
  const query = aftrDb().from("aftr_dining_reservations").update({ status, amount_due: amount }).eq("id", id).eq("status", "requested");
  const { data, error } = await (intent === "approve" ? query.gt("starts_at", new Date().toISOString()) : query).select("id").maybeSingle();
  if (error || !data) return { error: "This request has already been handled or the requested time has passed." };
  revalidatePath("/admin/dining");
  revalidatePath("/passes");
  return { message: "Reservation updated." };
}
