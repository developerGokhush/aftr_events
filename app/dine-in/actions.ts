"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { aftrDb } from "@/lib/aftr-db";
import { diningColumns, parseDiningTime, type DiningReservation } from "@/lib/aftr-dining";
import { textField, uuidPattern } from "@/lib/aftr-model";
import { getVerifiedCustomer } from "@/lib/customer-auth";
import { getDiningPayment, validateDiningPayment } from "@/lib/dining-payments";
import type { FormResult } from "@/app/aftr-actions";

export async function requestDining(_: FormResult, form: FormData): Promise<FormResult> {
  const customer = await getVerifiedCustomer();
  if (!customer) return { error: "Sign in to request a table." };
  const cafeId = textField(form, "cafe");
  const startsAt = parseDiningTime(textField(form, "date"), textField(form, "time"));
  const guests = Number(textField(form, "guests"));
  if (!uuidPattern.test(cafeId) || !startsAt || !Number.isInteger(guests) || guests < 1 || guests > 20) {
    return { error: "Choose a date and time in the next 90 days and a party of 1 to 20." };
  }
  const db = aftrDb();
  const { data: cafe, error: cafeError } = await db.from("aftr_content").select("id,title")
    .eq("id", cafeId).eq("kind", "cafe").eq("published", true).maybeSingle();
  if (cafeError || !cafe) return { error: "This venue is unavailable for dining requests." };
  const { error } = await db.from("aftr_dining_reservations").insert({
    customer_id: customer.id, customer_email: customer.email, cafe_id: cafe.id, cafe_title: cafe.title, starts_at: startsAt, guests,
  });
  if (error && error.code !== "23505") return { error: "We couldn’t save your request. Try again shortly." };

  revalidatePath("/passes");
  revalidatePath("/admin/dining");
  redirect("/passes?view=dining");
}

export async function manageDiningPayment(_: FormResult, form: FormData): Promise<FormResult> {
  const customer = await getVerifiedCustomer();
  if (!customer) return { error: "Sign in to manage your payment." };
  const id = textField(form, "reservation");
  const intent = textField(form, "intent");
  if (!uuidPattern.test(id) || (intent !== "pay" && intent !== "check")) return { error: "This reservation is unavailable." };
  const db = aftrDb();
  const { data: booking, error } = await db.from("aftr_dining_reservations").select(diningColumns)
    .eq("id", id).eq("customer_id", customer.id).maybeSingle<DiningReservation>();
  if (error || !booking) return { error: "We couldn’t find this reservation." };
  if (booking.paid_at) return { message: "Payment received. Your table is confirmed." };
  if (booking.status !== "payment_due") return { error: "There is no payment due for this reservation." };

  let checkout: string | undefined;
  try {
    const link = await getDiningPayment(booking, intent === "pay");
    if (!link) return Date.parse(booking.starts_at) <= Date.now() ? { error: "The payment window has closed." } : { message: "No completed payment yet." };
    const payment = validateDiningPayment(booking, link);
    if (!payment) return { error: "We couldn’t verify the payment link. Contact AFTR for help." };
    const update = payment.paid ? { status: "confirmed", paid_at: new Date().toISOString(), payment_link_id: payment.id } : { payment_link_id: payment.id };
    const { data: updated, error: updateError } = await db.from("aftr_dining_reservations").update(update)
      .eq("id", id).eq("customer_id", customer.id).eq("status", "payment_due").select("id").maybeSingle();
    if (updateError) throw updateError;
    revalidatePath("/passes");
    revalidatePath("/admin/dining");
    if (payment.paid) return { message: "Payment verified. Your table is confirmed." };
    if (!updated) return { message: "This reservation has already been updated." };
    if (intent === "check") return { message: "No completed payment yet." };
    if (!payment.payable || Date.parse(booking.starts_at) <= Date.now()) return { error: "The payment window has closed." };
    checkout = payment.href;
  } catch (error) {
    console.error("AFTR dining payment:", error instanceof Error ? error.message : "Payment persistence failed");
    return { error: "Payment is temporarily unavailable. If you already paid, use Check payment before trying again." };
  }
  redirect(checkout);
}
