"use server";

import { revalidatePath } from "next/cache";
import { isAdmin } from "@/lib/admin-auth";
import { aftrDb } from "@/lib/aftr-db";
import { parseDiningAmount } from "@/lib/aftr-dining";
import { textField, uuidPattern } from "@/lib/aftr-model";
import type { FormResult } from "@/app/aftr-actions";

export async function decideDining(_: FormResult, form: FormData): Promise<FormResult> {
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
