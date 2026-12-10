"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";

export function RetryButton({ onRetry, small = false }: { onRetry?: () => void | Promise<void>; small?: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function retry() {
    startTransition(async () => {
      if (onRetry) await onRetry();
      else router.refresh();
    });
  }

  return <button type="button" className={`af-button af-black${small ? " af-button-small" : ""}`}
    onClick={retry} disabled={pending} aria-busy={pending}>
    <RefreshCw size={16} className={pending ? "af-retry-spin" : undefined} aria-hidden="true" />
    {pending ? "Retrying…" : "Try again"}
  </button>;
}
