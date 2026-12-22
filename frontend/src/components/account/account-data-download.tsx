"use client";

import { useState } from "react";
import { ArrowDownToLine } from "lucide-react";
import { LoadError } from "@/components/ui/states";

export function AccountDataDownload() {
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  async function download() {
    setPending(true);
    setFailed(false);
    try {
      const response = await fetch("/account/data", { cache: "no-store" });
      if (response.redirected) {
        const target = new URL(response.url);
        if (target.origin === window.location.origin && target.pathname === "/passes") {
          window.location.assign(target.href);
          return;
        }
      }
      if (!response.ok || !response.headers.has("Content-Disposition")) throw new Error("Download unavailable.");
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = "aftr-account-data.json";
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setFailed(true);
    } finally {
      setPending(false);
    }
  }

  return failed ? <LoadError compact title="Your data export couldn’t load" onRetry={download} /> :
    <a href="/account/data" className="af-button af-outline" aria-busy={pending} onClick={event => {
      if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      event.preventDefault();
      if (!pending) void download();
    }}><ArrowDownToLine size={17} aria-hidden="true" /> {pending ? "Preparing your data…" : "Download my data"}</a>;
}
