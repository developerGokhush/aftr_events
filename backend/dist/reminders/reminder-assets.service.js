"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.uploadReminderAsset = uploadReminderAsset;
const node_crypto_1 = require("node:crypto");
const reminder_delivery_service_1 = require("./reminder-delivery.service");
const reminder_draft_1 = require("../shared/reminder-draft");
const reminder_file_types_1 = require("./reminder-file-types");
async function uploadReminderAsset(request) {
    const denied = (0, reminder_delivery_service_1.authorizeReminder)(request);
    if (denied)
        return denied;
    try {
        if (Number(request.headers.get("content-length") || 0) > reminder_draft_1.MAX_FILE_BYTES + 20000)
            throw new Error("Files must be 3 MB or smaller.");
        const file = (await request.formData()).get("file");
        if (!(file instanceof File) || !file.size || file.size > reminder_draft_1.MAX_FILE_BYTES)
            throw new Error("Upload an image, PDF, UTF‑8 text file, or Office document of 3 MB or less.");
        const bytes = await file.arrayBuffer();
        if (!(0, reminder_file_types_1.matchesReminderFileType)(file.type, Buffer.from(bytes)))
            throw new Error("The attachment contents don’t match a supported file type.");
        const id = (0, node_crypto_1.randomUUID)();
        const name = file.name.replace(/[\p{Cc}\p{Cf}/\\]/gu, "_").slice(0, 150);
        const path = `${id}/${name}`;
        const db = (0, reminder_delivery_service_1.reminderDB)();
        const storage = (0, reminder_delivery_service_1.reminderStorage)().from("reminder-assets");
        const { error } = await storage.upload(path, bytes, { contentType: file.type, upsert: false });
        if (error)
            throw new Error("Upload failed. Check that the private reminder-assets bucket exists.");
        const { error: insertError } = await db.from("email_reminder_assets").insert({ id, name, mime: file.type, size: file.size, path });
        if (insertError) {
            await storage.remove([path]);
            throw new Error("Could not save the attachment.");
        }
        return Response.json({ id, name, mime: file.type, size: file.size });
    }
    catch (error) {
        return (0, reminder_delivery_service_1.reminderError)(error);
    }
}
//# sourceMappingURL=reminder-assets.service.js.map