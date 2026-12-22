import { PublicShell } from "@/components/layout/site";
import { EmptyState } from "@/components/ui/states";

export default function NotFound() {
  return <PublicShell><main className="af-wrap af-section">
    <EmptyState heading="h1" title="Page not found" text="Check the link or head back to AFTR." href="/" label="Back to AFTR" back />
  </main></PublicShell>;
}
