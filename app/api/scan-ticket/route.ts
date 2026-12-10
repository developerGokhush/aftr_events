import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/admin-auth";
import { aftrDb } from "@/lib/aftr-db";
import { uuidPattern } from "@/lib/aftr-model";

export async function POST(req: Request) {
  if (!await isAdmin()) return NextResponse.json({ error: "Organizer sign-in required." }, { status: 401 });
  try {
    const { qr_code } = await req.json();
    if (typeof qr_code !== "string" || !uuidPattern.test(qr_code)) return NextResponse.json({ error: "Invalid ticket code." }, { status: 400 });
    const db = aftrDb();
    const { data: booking, error } = await db.from("bookings").select("id,event_id,user_name,tickets").eq("id", qr_code).maybeSingle();
    if (error) throw error;
    if (!booking) return NextResponse.json({ error: "Ticket was not found." }, { status: 404 });

    const { error: scanError } = await db.from("scanned_tickets").insert({ booking_id: booking.id, event_id: booking.event_id });
    if (scanError?.code === "23505") return NextResponse.json({ error: "This ticket has already been checked in." }, { status: 409 });
    if (scanError) throw scanError;

    return NextResponse.json({ success: true, message: "Entry granted", details: { user_name: booking.user_name, tickets: booking.tickets } });
  } catch (error) {
    console.error("AFTR ticket scan:", error);
    return NextResponse.json({ error: "Unable to check in this ticket." }, { status: 500 });
  }
}
