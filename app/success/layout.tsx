import { PublicShell } from "@/components/aftr/site";

export const metadata = { title: "Booking confirmation", robots: { index: false, follow: false } };

export default function ConfirmationLayout({ children }: { children: React.ReactNode }) {
  return <PublicShell>{children}</PublicShell>;
}
