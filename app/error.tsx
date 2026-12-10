"use client";

import Link from "next/link";
import { LoadError } from "@/components/aftr/states";

export default function RouteError({ unstable_retry }: { unstable_retry: () => void }) {
  return <main className="af-site">
    <div className="af-wrap af-section af-stack">
      <Link href="/" aria-label="AFTR Hyderabad home" className="af-wordmark">AFTR<span>.</span><small>HYD</small></Link>
      <LoadError heading="h1" title="This page couldn’t load" text="Try loading it again, or head back to AFTR." href="/" label="Back to AFTR" onRetry={unstable_retry} />
    </div>
  </main>;
}
