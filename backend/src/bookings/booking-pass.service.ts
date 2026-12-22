import { isAdmin } from "../auth/organizer-session.service";
import { aftrDb } from "../database/database";
import { getCustomerSession } from "../auth/customer-session.service";
import { passQr } from "./pass-qr.service";
import { uuidPattern } from "@/shared/aftr-model";

export async function getBookingPass(id: string) {
  const missing = () => Response.json({ error: "Booking not found." }, { status: 404 });
  if (!uuidPattern.test(id)) return missing();
  try {
    const organizer = await isAdmin();
    const { customer, unavailable } = organizer ? { customer: null, unavailable: false } : await getCustomerSession();
    if (unavailable) return Response.json({ error: "Unable to check your sign-in." }, { status: 503 });
    if (!organizer && !customer) return Response.json({ error: "Sign in with your booking email." }, { status: 401 });
    const { data, error } = await aftrDb().from("bookings")
      .select("id,payment_id,user_name,user_email,tickets,events(name,date,time,venue,location,image_urls,terms_conditions)").eq("id", id).maybeSingle();
    if (error) throw error;
    if (!data || (!organizer && data.user_email?.trim().toLowerCase() !== customer!.email)) return missing();
    return Response.json({
      id: data.id, payment_id: data.payment_id, user_name: data.user_name,
      tickets: data.tickets, events: data.events, qr: await passQr(data.id),
    });
  } catch {
    return Response.json({ error: "Unable to load the booking." }, { status: 503 });
  }
}
