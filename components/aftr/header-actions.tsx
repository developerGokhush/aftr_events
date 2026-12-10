"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Check, ChevronDown, Coffee, LogOut, MapPin, Search, Settings, Ticket, UserRound, Utensils, X } from "lucide-react";
import { setBrowseArea } from "@/app/location-actions";
import { signOutCustomer } from "@/app/passes/actions";
import { neighborhoods } from "@/lib/aftr-location";
import { CustomerSignInLink } from "./customer-sign-in";

export function HeaderActions({ email, area }: { email?: string; area: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const [panel, setPanel] = useState<"location" | "account" | null>(null);
  const [query, setQuery] = useState("");
  const [error, setError] = useState(false);
  const [pending, startTransition] = useTransition();
  const root = useRef<HTMLDivElement>(null);
  const locationButton = useRef<HTMLButtonElement>(null);
  const accountButton = useRef<HTMLButtonElement>(null);
  const search = useRef<HTMLInputElement>(null);

  function close() {
    (panel === "location" ? locationButton : accountButton).current?.focus();
    setPanel(null);
  }

  useEffect(() => {
    if (!panel) return;
    if (panel === "location") search.current?.focus();
    function onPointer(event: PointerEvent) {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setPanel(null);
    }
    function onEscape(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      (panel === "location" ? locationButton : accountButton).current?.focus();
      setPanel(null);
    }
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onEscape);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onEscape);
    };
  }, [panel]);

  function selectArea(value: string) {
    startTransition(async () => {
      try {
        await setBrowseArea(value);
        const params = new URLSearchParams(window.location.search);
        if ((pathname === "/dine-in" || pathname === "/events") && params.has("area")) {
          params.delete("area");
          router.replace(params.size ? `${pathname}?${params}` : pathname, { scroll: false });
        }
        locationButton.current?.focus();
        setPanel(null);
      } catch {
        setError(true);
      }
    });
  }

  const matches = neighborhoods.filter(item => item.toLowerCase().includes(query.trim().toLowerCase()));
  return <div className="af-header-controls" ref={root}>
    <button type="button" className="af-location-toggle" ref={locationButton} aria-label={`Choose location, ${area || "Hyderabad"}`} aria-expanded={panel === "location"}
      onClick={() => { setQuery(""); setError(false); setPanel(panel === "location" ? null : "location"); }}>
      <MapPin size={17} aria-hidden="true" /><span>{area || "Hyderabad"}</span><ChevronDown size={13} aria-hidden="true" />
    </button>
    {email ? <>
      <Link href="/passes" prefetch={false} className="af-button af-button-small af-outline af-header-passes" onClick={() => setPanel(null)}><Ticket size={16} aria-hidden="true" /> My Passes</Link>
      <button type="button" ref={accountButton} className="af-account-toggle" aria-label="Account details" aria-expanded={panel === "account"} onClick={() => setPanel(panel === "account" ? null : "account")}><UserRound size={18} aria-hidden="true" /></button>
    </> : <CustomerSignInLink className="af-button af-button-small af-outline af-header-passes" onOpen={() => setPanel(null)}><UserRound size={16} aria-hidden="true" /> Sign in</CustomerSignInLink>}

    {panel === "location" && <section className="af-header-popover af-location-popover" aria-labelledby="af-location-heading">
      <div className="af-popover-heading"><div><h2 id="af-location-heading">Choose your location</h2><p>Find events and cafés around Hyderabad.</p></div><button type="button" onClick={close} aria-label="Close location picker"><X size={18} /></button></div>
      <label className="af-location-search"><Search size={16} aria-hidden="true" /><input ref={search} type="search" aria-label="Search neighborhoods" placeholder="Search neighborhoods" value={query} onChange={event => setQuery(event.target.value)} /></label>
      <div className="af-location-options" aria-busy={pending}>
        {!query.trim() && <button type="button" onClick={() => selectArea("")} disabled={pending} aria-pressed={!area}><MapPin size={16} /> All Hyderabad {!area && <Check size={16} />}</button>}
        {matches.map(item => <button key={item} type="button" onClick={() => selectArea(item)} disabled={pending} aria-pressed={area === item}>{item}{area === item && <Check size={16} />}</button>)}
        {!matches.length && <p>No neighborhoods match your search.</p>}
      </div>
      {error && <p className="af-feedback is-error" role="alert">Couldn’t update your location. Try again.</p>}
    </section>}

    {panel === "account" && email && <section className="af-header-popover af-account-popover" aria-labelledby="af-account-heading">
      <div className="af-popover-heading"><div><h2 id="af-account-heading">Your account</h2><p>{email}</p></div><button type="button" onClick={close} aria-label="Close account details"><X size={18} /></button></div>
      <nav aria-label="Account navigation" className="af-account-links">
        <Link href="/account" prefetch={false} onClick={() => setPanel(null)}><Settings size={18} /> Account settings</Link>
        <Link href="/passes" prefetch={false} onClick={() => setPanel(null)}><Ticket size={18} /> Event bookings & tickets</Link>
        <Link href="/passes?view=offers" prefetch={false} onClick={() => setPanel(null)}><Coffee size={18} /> Café passes</Link>
        <Link href="/passes?view=dining" prefetch={false} onClick={() => setPanel(null)}><Utensils size={18} /> Dining bookings</Link>
      </nav>
      <form action={signOutCustomer}><button className="af-account-signout"><LogOut size={17} /> Sign out</button></form>
    </section>}
  </div>;
}
