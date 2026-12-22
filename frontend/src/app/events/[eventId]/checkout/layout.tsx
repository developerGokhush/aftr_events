import { PublicShell } from "@/components/layout/site";

export const metadata = { title: "Checkout", robots: { index: false, follow: false } };

export default function CheckoutLayout({ children }: { children: React.ReactNode }) {
  return <PublicShell>{children}</PublicShell>;
}
