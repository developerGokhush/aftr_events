import { NextResponse } from "next/server";
import { aftrDb } from "@/lib/aftr-db";
import { passQr } from "@/lib/aftr-qr";
import { uuidPattern } from "@/lib/aftr-model";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const headers = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow" };
  if (!uuidPattern.test(id)) return NextResponse.json({ error: "Booking not found." }, { status: 404, headers });
  try {
    const { data, error } = await aftrDb().from("bookings")
      .select("id,payment_id,user_name,tickets,events(name,date,time,venue,location,image_urls,terms_conditions)").eq("id", id).maybeSingle();
    if (error) throw error;
    return data ? NextResponse.json({ ...data, qr: await passQr(data.id) }, { headers }) : NextResponse.json({ error: "Booking not found." }, { status: 404, headers });
  } catch (error) {
    console.error("AFTR booking pass:", error);
    return NextResponse.json({ error: "Unable to load the booking." }, { status: 503, headers });
  }
}
