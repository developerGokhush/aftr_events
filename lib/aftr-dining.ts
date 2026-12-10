export type DiningStatus = "requested" | "payment_due" | "confirmed" | "declined";

export const diningStatusLabel: Record<DiningStatus, string> = {
  requested: "Awaiting confirmation",
  payment_due: "Payment due",
  confirmed: "Confirmed",
  declined: "Declined",
};

const diningDate = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });
export const formatDiningDate = (value: string) => diningDate.format(new Date(value));

export function parseDiningTime(date: string, time: string, now = Date.now()) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return null;
  const local = `${date}T${time}:00`;
  const timestamp = Date.parse(`${local}+05:30`);
  if (!Number.isFinite(timestamp) || timestamp <= now || timestamp > now + 90 * 86_400_000) return null;
  if (new Date(timestamp + 330 * 60_000).toISOString().slice(0, 19) !== local) return null;
  return new Date(timestamp).toISOString();
}

export function parseDiningAmount(value: string) {
  if (!value) return 0;
  const match = /^(\d{1,6})(?:\.(\d{1,2}))?$/.exec(value);
  if (!match) return null;
  const paise = Number(match[1]) * 100 + Number(match[2]?.padEnd(2, "0") ?? 0);
  return paise === 0 || (paise >= 100 && paise <= 10000000) ? paise : null;
}

export type DiningReservation = {
  id: string;
  cafe_title: string;
  starts_at: string;
  guests: number;
  status: DiningStatus;
  amount_due: number;
  payment_link_id: string | null;
  paid_at: string | null;
};

export const diningColumns = "id,cafe_title,starts_at,guests,status,amount_due,payment_link_id,paid_at";
