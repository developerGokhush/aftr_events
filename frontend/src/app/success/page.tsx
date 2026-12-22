"use client";

import { useEffect, useState } from "react";
import SuccessView from "@/components/bookings/success-view";
import { TicketSkeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/states";
import { uuidPattern } from "@/shared/aftr-model";

type Selection = { ids: string[]; tickets: { name: string; quantity: number }[] };

export default function SuccessPage() {
  const [selection, setSelection] = useState<Selection | null>();

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      try {
        const codes: unknown = JSON.parse(sessionStorage.getItem("success_qrcodes") || "[]");
        const tickets: unknown = JSON.parse(sessionStorage.getItem("success_tickets") || "[]");
        const ids = Array.isArray(codes) ? codes.filter(id => typeof id === "string" && uuidPattern.test(id)) : [];
        if (ids.length) {
          setSelection({ ids, tickets: Array.isArray(tickets) ? tickets : [] });
          return;
        }
      } catch {}
      setSelection(null);
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  if (selection === undefined) return <TicketSkeleton confirmation />;
  if (!selection) return <main className="af-wrap af-section"><EmptyState heading="h1" title="No recent booking in this tab"
    text="Confirmed tickets are saved in My Passes." href="/passes" label="My Passes" /></main>;

  return <SuccessView bookingIds={selection.ids} tickets={selection.tickets} />;
}
