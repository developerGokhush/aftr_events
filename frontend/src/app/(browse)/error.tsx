"use client";

import { LoadError } from "@/components/ui/states";

export default function BrowseError({ retry }: { retry: () => void }) {
  return <main className="af-wrap af-section">
    <LoadError heading="h1" title="This page couldn’t load" text="Try loading it again, or head back to AFTR." href="/" label="Back to AFTR" back onRetry={retry} />
  </main>;
}
