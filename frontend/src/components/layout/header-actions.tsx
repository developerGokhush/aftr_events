"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Coffee, LogOut, Settings, Ticket, UserRound, Utensils, X } from "lucide-react";
import { signOutCustomer } from "@/app/passes/actions";
import { CustomerSignInLink } from "@/components/account/customer-sign-in";
import { LocationPicker } from "@/components/layout/location-picker";

export function HeaderActions({ email, area }: { email?: string; area: string }) {
  const pathname = usePathname();
  const [accountOpen, setAccountOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const accountButton = useRef<HTMLButtonElement>(null);

  function closeAccount() {
    accountButton.current?.focus();
    setAccountOpen(false);
  }

  useEffect(() => {
    if (!accountOpen) return;
    function onPointer(event: PointerEvent) {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setAccountOpen(false);
    }
    function onEscape(event: KeyboardEvent) {
      if (event.key === "Escape") closeAccount();
    }
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onEscape);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onEscape);
    };
  }, [accountOpen]);

  return <div className="af-header-controls" data-signed-in={email ? "" : undefined} ref={root}>
    <LocationPicker area={area} onOpen={() => setAccountOpen(false)} />
    {email ? <>
      <Link href="/passes" prefetch={false} className="af-header-link" aria-current={pathname === "/passes" ? "page" : undefined} onClick={() => setAccountOpen(false)}><Ticket size={16} aria-hidden="true" /> My Passes</Link>
      <button type="button" ref={accountButton} className="af-account-toggle" aria-label="Account details" aria-expanded={accountOpen} onClick={() => setAccountOpen(!accountOpen)}><UserRound size={18} aria-hidden="true" /></button>
    </> : <CustomerSignInLink className="af-header-link af-header-signin" onOpen={() => setAccountOpen(false)}><UserRound size={16} aria-hidden="true" /> Sign in</CustomerSignInLink>}

    {email && <section className="af-header-popover af-account-popover" hidden={!accountOpen} aria-labelledby="af-account-heading">
      <div className="af-popover-heading"><div><h2 id="af-account-heading">Your account</h2><p>{email}</p></div><button type="button" onClick={closeAccount} aria-label="Close account details"><X size={18} /></button></div>
      <nav aria-label="Account navigation" className="af-account-links">
        <Link href="/account" prefetch={false} onClick={() => setAccountOpen(false)}><Settings size={18} /> Account settings</Link>
        <Link href="/passes" prefetch={false} onClick={() => setAccountOpen(false)}><Ticket size={18} /> Event bookings & tickets</Link>
        <Link href="/passes?view=offers" prefetch={false} onClick={() => setAccountOpen(false)}><Coffee size={18} /> Café passes</Link>
        <Link href="/passes?view=dining" prefetch={false} onClick={() => setAccountOpen(false)}><Utensils size={18} /> Dining bookings</Link>
      </nav>
      <form action={signOutCustomer}><button className="af-account-signout"><LogOut size={17} /> Sign out</button></form>
    </section>}
  </div>;
}
