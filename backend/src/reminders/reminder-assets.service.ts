import { randomUUID } from "node:crypto";
import { authorizeReminder, reminderDB, reminderError, reminderStorage } from "./reminder-delivery.service";
import { MAX_FILE_BYTES } from "@/shared/reminder-draft";
import { matchesReminderFileType } from "./reminder-file-types";

export async function uploadReminderAsset(request: Request) {
  const denied = authorizeReminder(request);
  if (denied) return denied;
  try {
    if (Number(request.headers.get("content-length") || 0) > MAX_FILE_BYTES + 20000) throw new Error("Files must be 3 MB or smaller.");
    const file = (await request.formData()).get("file");
    if (!(file instanceof File) || !file.size || file.size > MAX_FILE_BYTES) throw new Error("Upload an image, PDF, UTF‑8 text file, or Office document of 3 MB or less.");
    const bytes = await file.arrayBuffer();
    if (!matchesReminderFileType(file.type, Buffer.from(bytes))) throw new Error("The attachment contents don’t match a supported file type.");
    const id = randomUUID();
    const name = file.name.replace(/[\p{Cc}\p{Cf}/\\]/gu, "_").slice(0, 150);
    const path = `${id}/${name}`;
    const db = reminderDB();
    const storage = reminderStorage().from("reminder-assets");
    const { error } = await storage.upload(path, bytes, { contentType: file.type, upsert: false });
    if (error) throw new Error("Upload failed. Check that the private reminder-assets bucket exists.");
    const { error: insertError } = await db.from("email_reminder_assets").insert({ id, name, mime: file.type, size: file.size, path });
    if (insertError) { await storage.remove([path]); throw new Error("Could not save the attachment."); }
    return Response.json({ id, name, mime: file.type, size: file.size });
  } catch (error) { return reminderError(error); }
}
