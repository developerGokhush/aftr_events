"use client";

import Link from "next/link";
import { Wordmark } from "@/components/layout/wordmark";
import { LoadError } from "@/components/ui/states";

export default function RouteError({ retry }: { retry: () => void }) {
  return <main className="af-site">
    <div className="af-wrap af-section af-stack">
      <Link href="/" aria-label="AFTR Hyderabad home" className="justify-self-start"><Wordmark /></Link>
      <LoadError heading="h1" title="This page couldn’t load" text="Try loading it again, or head back to AFTR." href="/" label="Back to AFTR" back onRetry={retry} />
    </div>
  </main>;
}
