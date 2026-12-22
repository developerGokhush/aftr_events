import { isAdmin } from "../auth/organizer-session.service";
import { aftrDb } from "../database/database";
import { uuidPattern } from "@/shared/aftr-model";

export async function getBookingOptions(request: Request) {
  const headers = { "Cache-Control": "private, no-store" };
  if (!await isAdmin()) return Response.json({ error: "Organizer sign-in required." }, { status: 401, headers });

  const id = new URL(request.url).searchParams.get("event");
  if (id && !uuidPattern.test(id)) return Response.json({ error: "Choose a valid event." }, { status: 400, headers });

  try {
    const db = aftrDb();
    const { data, error } = id
      ? await db.from("ticket_types").select("id,name,price").eq("event_id", id).not("is_listed", "is", false).order("created_at").order("id")
      : await db.from("events").select("id,name,date").order("created_at", { ascending: false });
    if (error) throw error;
    return Response.json(data ?? [], { headers });
  } catch (error) {
    console.error("AFTR organizer booking options:", error);
    return Response.json({ error: "Booking options couldn’t load." }, { status: 503, headers });
  }
}
