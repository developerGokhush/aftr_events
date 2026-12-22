import type { ReactNode } from "react";
import { PublicShell } from "@/components/layout/site";

export default function BrowseLayout({ children }: { children: ReactNode }) {
  return <PublicShell>{children}</PublicShell>;
}
