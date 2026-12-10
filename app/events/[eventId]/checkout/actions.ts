"use server";

import { redirect } from "next/navigation";
import { uuidPattern } from "@/lib/aftr-model";
import { revokeCustomerSession } from "@/lib/customer-auth";

export async function changeCheckoutEmail(eventId: string) {
  if (!uuidPattern.test(eventId)) redirect("/events");
  await revokeCustomerSession();
  redirect(`/events/${eventId}/checkout`);
}
