import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { authorizeReminder, reminderDB, reminderError, reminderStorage } from "@/lib/reminder-server";
import { MAX_FILE_BYTES } from "@/lib/reminders";

export const runtime = "nodejs";
const allowed = new Set(["image/png", "image/jpeg", "image/webp", "image/gif", "application/pdf", "text/plain", "text/csv", "application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "application/vnd.ms-excel", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "application/vnd.ms-powerpoint", "application/vnd.openxmlformats-officedocument.presentationml.presentation"]);

export async function POST(request: Request) {
  const denied = authorizeReminder(request);
  if (denied) return denied;
  try {
    if (Number(request.headers.get("content-length") || 0) > MAX_FILE_BYTES + 20000) throw new Error("Files must be 3 MB or smaller.");
    const file = (await request.formData()).get("file");
    if (!(file instanceof File) || !file.size || file.size > MAX_FILE_BYTES || !allowed.has(file.type)) throw new Error("Upload an image, PDF, text file, or Office document of 3 MB or less.");
    const id = randomUUID();
    const name = file.name.replace(/[\r\n/\\]/g, "_").slice(0, 150);
    const path = `${id}/${name}`;
    const db = reminderDB();
    const storage = reminderStorage().from("reminder-assets");
    const { error } = await storage.upload(path, await file.arrayBuffer(), { contentType: file.type, upsert: false });
    if (error) throw new Error("Upload failed. Check that the private reminder-assets bucket exists.");
    const { error: insertError } = await db.from("email_reminder_assets").insert({ id, name, mime: file.type, size: file.size, path });
    if (insertError) { await storage.remove([path]); throw new Error("Could not save the attachment."); }
    return NextResponse.json({ id, name, mime: file.type, size: file.size });
  } catch (error) { return reminderError(error); }
}
