import { redirect } from "../common/http/request-context";
import { uuidPattern } from "@/shared/aftr-model";
import { revokeCustomerSession } from "../auth/customer-session.service";

export async function changeCheckoutEmail(eventId: string) {
  if (!uuidPattern.test(eventId)) redirect("/events");
  await revokeCustomerSession();
  redirect(`/events/${eventId}/checkout`);
}
