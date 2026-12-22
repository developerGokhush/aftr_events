export const REMINDER_FIELDS = ["name", "email", "booking_id", "booking_url", "tickets", "event_name", "date", "time", "venue", "location"] as const;
export interface ReminderAsset { id: string; name: string; mime: string; size: number; path?: string }
export interface ReminderDraft {
  eventId: string;
  includeBookings: boolean;
  manualRecipients: string;
  subject: string;
  body: string;
  assetIds: string[];
}
export const MAX_FILE_BYTES = 3 * 1024 * 1024;
export const MAX_TOTAL_BYTES = 10 * 1024 * 1024;
