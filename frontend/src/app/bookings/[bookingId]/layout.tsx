import { PublicShell } from "@/components/layout/site";

export const metadata = { title: "Your ticket", robots: { index: false, follow: false, nocache: true } };

export default function BookingLayout({ children }: { children: React.ReactNode }) {
  return <PublicShell>{children}</PublicShell>;
}
