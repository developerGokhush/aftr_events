import type { Metadata } from "next";
import { AdminFrame } from "@/components/aftr/admin";
import { isAdmin } from "@/lib/admin-auth";

export const metadata: Metadata = { title: "Event Reminders", robots: { index: false, follow: false, googleBot: { index: false, follow: false, noimageindex: true } } };

export default async function ReminderLayout({ children }: { children: React.ReactNode }) {
  return <AdminFrame current="reminders" canSignOut={await isAdmin()}>{children}</AdminFrame>;
}
