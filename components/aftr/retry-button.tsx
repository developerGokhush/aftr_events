"use client";

import { useSyncExternalStore, useTransition } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";

const subscribe = () => () => {};

export function RetryButton({ onRetry, small = false, reload = false }: {
  onRetry?: () => void | Promise<void>; small?: boolean; reload?: boolean;
}) {
  const router = useRouter();
  const ready = useSyncExternalStore(subscribe, () => true, () => false);
  const [pending, startTransition] = useTransition();

  function retry() {
    if (onRetry) startTransition(onRetry);
    else if (reload) window.location.reload();
    else startTransition(() => router.refresh());
  }

  return <button type="button" className={`af-button af-black${small ? " af-button-small" : ""}`}
    onClick={retry} disabled={!ready || pending} aria-busy={pending}>
    <RefreshCw size={16} className={pending ? "af-retry-spin" : undefined} aria-hidden="true" />
    {pending ? "Retrying…" : "Try again"}
  </button>;
}
