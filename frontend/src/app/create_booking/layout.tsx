import { BackLink } from "@/components/ui/back-link";
import { AdminFrame, AdminHeading } from "@/components/admin/admin-shell";
import { requireAdmin } from "@/utils/auth/organizer-session";

export const metadata = { title: "Record a booking", robots: { index: false, follow: false } };

export default async function ManualBookingLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return <AdminFrame current="bookings">
    <BackLink href="/admin?tab=bookings">Back to bookings</BackLink>
    <AdminHeading title="Record a booking" description="Issue tickets for a payment received outside online checkout." />
    {children}
  </AdminFrame>;
}
