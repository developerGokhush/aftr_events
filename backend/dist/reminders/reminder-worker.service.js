"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.runReminderWorker = runReminderWorker;
const reminder_delivery_service_1 = require("./reminder-delivery.service");
async function runReminderWorker(request) {
    const denied = (0, reminder_delivery_service_1.authorizeReminder)(request, true);
    if (denied)
        return denied;
    try {
        return Response.json({ processed: await (0, reminder_delivery_service_1.processReminderQueue)() }, { headers: { "Cache-Control": "no-store" } });
    }
    catch (error) {
        return (0, reminder_delivery_service_1.reminderError)(error);
    }
}
//# sourceMappingURL=reminder-worker.service.js.map