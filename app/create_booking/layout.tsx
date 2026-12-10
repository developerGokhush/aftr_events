import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { AdminFrame, AdminHeading } from "@/components/aftr/admin";
import { requireAdmin } from "@/lib/admin-auth";

export const metadata = { title: "Record a booking", robots: { index: false, follow: false } };

export default async function ManualBookingLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return <AdminFrame current="bookings">
    <Link href="/admin?tab=bookings" className="af-back"><ArrowLeft size={15} /> All bookings</Link>
    <AdminHeading title="Record a booking" description="Issue tickets for a payment received outside online checkout." />
    {children}
  </AdminFrame>;
}
