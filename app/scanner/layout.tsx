import { AdminFrame, AdminHeading } from "@/components/aftr/admin";
import { requireAdmin } from "@/lib/admin-auth";

export const metadata = { title: "Ticket scanner", robots: { index: false, follow: false } };

export default async function ScannerLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return <AdminFrame current="scanner">
    <AdminHeading title="Ticket scanner" description="Scan the guest’s entry QR to check in their booking." />
    {children}
  </AdminFrame>;
}
