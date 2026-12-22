import type { Metadata } from "next";
import { AdminFrame } from "@/components/admin/admin-shell";
import { requireAdmin } from "@/utils/auth/organizer-session";

export const metadata: Metadata = { title: "Event Reminders", robots: { index: false, follow: false, googleBot: { index: false, follow: false, noimageindex: true } } };

export default async function ReminderLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return <AdminFrame current="reminders">{children}</AdminFrame>;
}
