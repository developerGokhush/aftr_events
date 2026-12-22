"use client";

import { usePathname, useRouter } from "next/navigation";
import { useDeferredValue, useEffect, useId, useMemo, useOptimistic, useRef, useState, useTransition } from "react";
import { Check, ChevronDown, MapPin, Search, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { easeOut, gentleSpring } from "@/components/motion/tokens";
import { useMotionPreference } from "@/components/motion/use-motion-preference";
import { setBrowseArea } from "@/app/location-actions";
import { showDialogFrom } from "@/components/motion/dialog-origin";
import { LoadingArea, Skeleton } from "@/components/ui/skeleton";
import { EmptyState, LoadError } from "@/components/ui/states";
import type { BrowseLocation } from "@/shared/contracts/aftr-api";

type Catalog = { status: "loading" | "error" } | { status: "ready"; areas: BrowseLocation[] };

function searchKey(value: string) {
  return value.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim()
    .replace(/\b(?:hi tech|hitech) city\b/g, "hitec city");
}

function listingSummary(location: BrowseLocation) {
  return [
    location.upcomingEvents && `${location.upcomingEvents} upcoming ${location.upcomingEvents === 1 ? "event" : "events"}`,
    location.cafes && `${location.cafes} ${location.cafes === 1 ? "café" : "cafés"}`,
    location.pastEvents && `${location.pastEvents} past ${location.pastEvents === 1 ? "event" : "events"}`,
  ].filter(Boolean).join(" · ");
}

function locationPriority(location: BrowseLocation, selected: string) {
  if (location.name === selected) return 3;
  if (location.upcomingEvents || location.cafes) return 2;
  return location.pastEvents ? 1 : 0;
}

export function LocationPicker({ area, onOpen }: { area: string; onOpen: () => void }) {
  const pathname = usePathname();
  const router = useRouter();
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const request = useRef<AbortController | null>(null);
  const loadedAt = useRef(0);
  const saving = useRef(false);
  const [open, setOpen] = useState(false);
  const [catalog, setCatalog] = useState<Catalog>({ status: "loading" });
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const [displayArea, setDisplayArea] = useOptimistic(area);
  const reduced = !useMotionPreference();

  useEffect(() => () => request.current?.abort(), []);

  async function loadLocations() {
    if (catalog.status === "ready" && Date.now() - loadedAt.current < 15_000) return;
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    if (catalog.status !== "ready") setCatalog({ status: "loading" });
    try {
      const response = await fetch("/api/browse-locations", { signal: controller.signal });
      if (!response.ok) throw new Error("Couldn’t load locations");
      const { areas }: { areas: BrowseLocation[] } = await response.json();
      if (!controller.signal.aborted) {
        loadedAt.current = Date.now();
        setCatalog({ status: "ready", areas });
      }
    } catch {
      if (!controller.signal.aborted) setCatalog({ status: "error" });
    }
  }

  function updateQuery(value: string) {
    setQuery(value);
  }

  function selectArea(value: string) {
    if (saving.current) return;
    saving.current = true;
    setError("");
    startTransition(async () => {
      setDisplayArea(value);
      try {
        const result = await setBrowseArea(value);
        if (result.error) {
          setError(result.error);
          return;
        }
        const params = new URLSearchParams(window.location.search);
        if ((pathname === "/events" || pathname === "/dine-in") && (params.has("area") || params.has("page"))) {
          params.delete("area");
          params.delete("page");
          router.replace(params.size ? `${pathname}?${params}` : pathname, { scroll: false });
        }
        dialog.current?.close();
      } catch {
        setError("Couldn’t update your location. Try again.");
      } finally {
        saving.current = false;
      }
    });
  }

  const terms = searchKey(useDeferredValue(query));
  const ranked = useMemo(() => catalog.status === "ready"
    ? [...catalog.areas].sort((a, b) => locationPriority(b, area) - locationPriority(a, area))
      .map(location => ({ location, key: searchKey(location.name), detail: listingSummary(location) }))
    : [], [area, catalog]);
  const matches = useMemo(() => ranked.filter(row => row.key.includes(terms)), [ranked, terms]);

  return <>
    <button type="button" className="af-location-toggle" aria-haspopup="dialog" aria-controls={id} aria-expanded={open}
      aria-label={`Choose location, ${displayArea || "Hyderabad"}`} onClick={event => {
        if (!dialog.current || dialog.current.open) return;
        onOpen();
        updateQuery("");
        setError("");
        showDialogFrom(dialog.current, event.currentTarget);
        setOpen(true);
        if (window.matchMedia("(pointer: fine)").matches) search.current?.focus();
        void loadLocations();
      }}>
      <MapPin className="af-location-pin" size={17} aria-hidden="true" /><span>{displayArea || "Hyderabad"}</span><ChevronDown className="af-location-chevron" size={13} aria-hidden="true" />
    </button>

    <dialog ref={dialog} id={id} className="af-ticket-dialog af-location-dialog" aria-labelledby={`${id}-title`}
      onClose={event => { if (!event.currentTarget.open) { request.current?.abort(); setOpen(false); } }}
      onClick={event => { if (event.target === event.currentTarget) dialog.current?.close(); }}>
      <div className="af-location-sheet">
        <header className="af-location-heading">
          <span className="af-icon-block af-lime"><MapPin size={20} aria-hidden="true" /></span>
          <div><h2 id={`${id}-title`}>Choose your location</h2><p>Find events and cafés around Hyderabad.</p></div>
          <button className="af-button af-button-small af-outline" type="button" aria-label="Close location picker" onClick={() => dialog.current?.close()}><X size={18} aria-hidden="true" /></button>
        </header>

        <div className="af-location-tools">
          <div className="af-location-search">
            <Search size={18} aria-hidden="true" />
            <input type="search" ref={search} aria-label="Search neighborhoods" placeholder="Search neighborhoods" value={query}
              maxLength={120} onChange={event => updateQuery(event.target.value)} onKeyDown={event => {
                if (event.key !== "Escape" || event.nativeEvent.isComposing) return;
                event.preventDefault();
                dialog.current?.close();
              }} />
            {query && <button type="button" aria-label="Clear neighborhood search" onClick={() => { updateQuery(""); search.current?.focus(); }}><X size={15} aria-hidden="true" /></button>}
          </div>
          <button type="button" className="af-location-option af-location-city" disabled={pending} aria-pressed={!displayArea} onClick={() => selectArea("")}>
            <span className="af-location-option-icon"><MapPin size={17} aria-hidden="true" /></span>
            <span><strong>All Hyderabad</strong><small>Browse across the city</small></span>
            {!displayArea && <Check className="af-location-check" size={18} aria-hidden="true" />}
          </button>
          {error && <p className="af-feedback is-error" role="alert">{error}</p>}
          {pending && <p className="af-location-note" role="status">Updating your location…</p>}
        </div>

        <section className="af-location-neighborhoods" aria-labelledby={`${id}-list`}>
          <h3 id={`${id}-list`}>{terms ? "Search results" : "Neighborhoods"}</h3>
          <motion.div layoutScroll className="af-location-results" aria-busy={catalog.status === "loading"}>
            {catalog.status === "loading" && <LoadingArea label="Loading neighborhoods">
              <ul className="af-location-list" aria-hidden="true">{[0, 1, 2].map(item => <li key={item}><div className="af-location-option"><Skeleton width={34} height={34} className="af-sk-pill" /><Skeleton width="45%" height={16} /></div></li>)}</ul>
            </LoadingArea>}
            {catalog.status === "error" && <LoadError compact title="Neighborhoods couldn’t load" onRetry={loadLocations} />}
            {catalog.status === "ready" && <ul className="af-location-list af-filter-list">
              <AnimatePresence initial={false} mode="popLayout">
              {matches.map(({ location, detail }) => {
                const selected = displayArea === location.name;
                return <motion.li key={location.name} layout={reduced ? false : "position"}
                  initial={reduced ? false : { opacity: 0 }} animate={{ opacity: 1, pointerEvents: "auto" }}
                  exit={reduced ? undefined : { opacity: 0, pointerEvents: "none" }}
                  transition={{ layout: gentleSpring, opacity: { duration: 0.15, ease: easeOut }, pointerEvents: { duration: 0 } }}>
                  <button type="button" className="af-location-option" disabled={pending} aria-pressed={selected} onClick={() => selectArea(location.name)}>
                  <span className="af-location-option-icon"><MapPin size={16} aria-hidden="true" /></span>
                  <span><strong>{location.name}</strong>{detail && <small>{detail}</small>}</span>
                  {selected && <Check className="af-location-check" size={17} aria-hidden="true" />}
                </button></motion.li>;
              })}
              </AnimatePresence>
            </ul>}
            {catalog.status === "ready" && !matches.length && <EmptyState compact title="No neighborhoods found" text="Try a different spelling or browse all Hyderabad." />}
          </motion.div>
        </section>
      </div>
    </dialog>
  </>;
}
