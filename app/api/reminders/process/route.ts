import { NextResponse } from "next/server";
import { authorizeReminder, processReminderQueue, reminderError } from "@/lib/reminder-server";

export const runtime = "nodejs";
export const maxDuration = 60;
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const denied = authorizeReminder(request, true);
  if (denied) return denied;
  try { return NextResponse.json({ processed: await processReminderQueue() }, { headers: { "Cache-Control": "no-store" } }); }
  catch (error) { return reminderError(error); }
}
