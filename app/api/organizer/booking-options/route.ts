import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/admin-auth";
import { aftrDb } from "@/lib/aftr-db";
import { uuidPattern } from "@/lib/aftr-model";

export async function GET(request: Request) {
  const headers = { "Cache-Control": "private, no-store" };
  if (!await isAdmin()) return NextResponse.json({ error: "Organizer sign-in required." }, { status: 401, headers });

  const id = new URL(request.url).searchParams.get("event");
  if (id && !uuidPattern.test(id)) return NextResponse.json({ error: "Choose a valid event." }, { status: 400, headers });

  try {
    const db = aftrDb();
    const { data, error } = id
      ? await db.from("ticket_types").select("id,name,price").eq("event_id", id).or("is_listed.is.null,is_listed.eq.true").order("created_at").order("id")
      : await db.from("events").select("id,name,date").order("created_at", { ascending: false });
    if (error) throw error;
    return NextResponse.json(data ?? [], { headers });
  } catch (error) {
    console.error("AFTR organizer booking options:", error);
    return NextResponse.json({ error: "Booking options couldn’t load." }, { status: 503, headers });
  }
}
