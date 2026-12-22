import { authorizeReminder, processReminderQueue, reminderError } from "./reminder-delivery.service";


export async function runReminderWorker(request: Request) {
  const denied = authorizeReminder(request, true);
  if (denied) return denied;
  try { return Response.json({ processed: await processReminderQueue() }, { headers: { "Cache-Control": "no-store" } }); }
  catch (error) { return reminderError(error); }
}
