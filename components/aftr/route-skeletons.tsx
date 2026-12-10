import { AdminFrame } from "./admin";
import { PublicShell } from "./site";
import { LoadingArea, Skeleton, SkeletonCards, SkeletonFields, SkeletonLines, SkeletonPasses, SkeletonQr, SkeletonRows } from "./skeleton";

function IntroSkeleton() {
  return <div className="af-intro"><div className="af-wrap af-sk-stack">
    <Skeleton width={116} height={26} className="af-sk-pill" />
    <Skeleton width="78%" className="af-sk-h1" />
    <SkeletonLines widths={["min(90%, 580px)", "min(68%, 460px)"]} />
  </div></div>;
}

function FilterSkeleton() {
  return <div className="af-sk-pills">{[86, 67, 95, 82].map(width => <Skeleton key={width} width={width} height={32} className="af-sk-pill" />)}</div>;
}

function PanelSkeleton({ fields = 0 }: { fields?: number }) {
  return <div className="af-panel af-sk-stack">
    <Skeleton width="46%" height={24} />
    {fields ? <SkeletonFields count={fields} /> : <SkeletonLines />}
    <Skeleton className="af-sk-button" />
  </div>;
}

export function DirectorySkeleton({ label }: { label: string }) {
  return <LoadingArea label={label}>
    <div className="af-sk-stack"><Skeleton width={180} height={15} /><SkeletonCards /></div>
  </LoadingArea>;
}

function HomeSkeleton() {
  return <>
    <div className="af-wrap af-hero">
      <div className="af-sk-stack">
        <Skeleton width={155} height={28} className="af-sk-pill" />
        <Skeleton width="90%" className="af-sk-display" /><Skeleton width="75%" className="af-sk-display af-sk-accent" />
        <SkeletonLines />
        <div className="af-sk-pills"><Skeleton className="af-sk-button" /><Skeleton className="af-sk-button" /></div>
        <div className="af-pillars">{[0, 1, 2].map(index => <div key={index} className="af-pillar"><Skeleton width={36} height={36} /><Skeleton width="50%" height={18} /></div>)}</div>
      </div>
      <div className="af-spotlight"><Skeleton className="af-spotlight-photo af-sk-image" /><div className="af-spotlight-info"><Skeleton width="70%" height={25} /><Skeleton width={40} height={40} className="af-sk-pill" /></div></div>
    </div>
    <div className="af-city-strip af-sk-city"><div className="af-wrap"><Skeleton width="56%" height={18} /></div></div>
  </>;
}

function EventSkeleton() {
  return <div className="af-wrap af-event-hero">
    <div className="af-event-toolbar"><Skeleton width={145} height={18} /><Skeleton width={75} height={36} className="af-sk-pill" /></div>
    <div className="af-event-layout">
      <div className="af-event-copy">
        <div className="af-sk-stack"><Skeleton width={105} height={25} className="af-sk-pill" /><Skeleton width="94%" className="af-sk-display" /><Skeleton width="75%" className="af-sk-display" /><Skeleton width="40%" height={15} /></div>
        <div className="af-event-facts">
          {[0, 1, 2].map(index => <div className={`af-event-fact af-sk-fact${index === 2 ? " af-event-venue" : ""}`} key={index}>
            <Skeleton className="af-icon-block" width={33} height={33} /><Skeleton width="48%" height={10} /><Skeleton width="82%" height={14} />
          </div>)}
        </div>
        <div className="af-event-ticket"><Skeleton width="36%" height={30} /><Skeleton className="af-sk-button" /></div>
      </div>
      <div className="af-event-gallery"><Skeleton className="af-event-poster af-sk-image" /></div>
    </div>
  </div>;
}

type PublicPage = "home" | "events" | "event" | "dine" | "cafe" | "about" | "contact" | "marketing" | "offers" | "offer" | "account" | "passes";
const publicLabels: Record<PublicPage, string> = {
  home: "Loading AFTR Hyderabad", events: "Loading experiences", event: "Loading event details", dine: "Loading the café guide", cafe: "Loading café details",
  about: "Loading About AFTR", contact: "Loading contact details", marketing: "Loading AFTR marketing", offers: "Loading café offers",
  offer: "Loading your café pass", account: "Loading your account", passes: "Loading your passes",
};

function PublicSkeletonContent({ page }: { page: PublicPage }) {
  if (page === "home") return <HomeSkeleton />;
  if (page === "event") return <EventSkeleton />;
  if (page === "account" || page === "passes") return <>
    <div className="af-customer-banner af-sk-dark"><div className="af-wrap af-customer-banner-inner">
      <div className="af-sk-stack"><Skeleton width="75%" className="af-sk-h1" /><SkeletonLines widths={["50%", "38%"]} /><Skeleton className="af-sk-button" /></div>
      <Skeleton className="af-customer-banner-mark af-sk-image" />
    </div></div>
    {page === "passes" ? <div className="af-wrap af-customer-content af-passes-content af-sk-stack"><FilterSkeleton /><Skeleton width={180} height={23} /><SkeletonPasses /></div> :
      <div className="af-wrap af-customer-content af-account-layout"><div className="af-panel"><SkeletonLines /></div><div className="af-stack"><PanelSkeleton fields={2} /><PanelSkeleton /></div></div>}
  </>;
  if (page === "dine" || page === "marketing") return <>
    <div className={page === "dine" ? "af-dark-section af-sk-dark" : "af-intro"}><div className={`af-wrap af-split af-dine-hero ${page === "dine" ? "af-section" : ""}`}>
      <div className="af-sk-stack"><Skeleton width={128} height={25} className="af-sk-pill" /><Skeleton width="83%" className="af-sk-h1" /><SkeletonLines /><Skeleton className="af-sk-button" /></div>
      <Skeleton className="af-photo-panel af-sk-image" />
    </div></div>
    <div className="af-wrap af-section af-sk-stack"><Skeleton width="54%" height={39} />{page === "dine" && <FilterSkeleton />}<SkeletonCards kind={page === "dine" ? "media" : "panel"} /></div>
  </>;
  return <>
    <IntroSkeleton />
    <div className="af-wrap af-section af-sk-stack">
      {page === "events" && <><div className="af-directory-tools"><Skeleton width={175} height={38} className="af-sk-pill" /><Skeleton width={260} height={38} className="af-sk-input" /></div><FilterSkeleton /><Skeleton width={180} height={15} /><SkeletonCards /></>}
      {page === "offers" && <SkeletonCards kind="panel" />}
      {page === "offer" && <div className="af-panel af-stack"><Skeleton width="55%" height={30} /><SkeletonQr size={220} /><Skeleton width="38%" height={15} /></div>}
      {page === "cafe" && <><Skeleton width={145} height={16} /><div className="af-split"><Skeleton className="af-photo-panel af-sk-image" /><div className="af-stack"><PanelSkeleton /><PanelSkeleton fields={2} /></div></div></>}
      {(page === "about" || page === "contact") && <div className="af-split"><PanelSkeleton /><PanelSkeleton fields={page === "about" ? 1 : 4} /></div>}
    </div>
  </>;
}

export function PublicRouteSkeleton({ page }: { page: PublicPage }) {
  return <PublicShell loading><main><LoadingArea label={publicLabels[page]}><PublicSkeletonContent page={page} /></LoadingArea></main></PublicShell>;
}

type AdminPage = "overview" | "events" | "event" | "bookings" | "customers" | "customer" | "dining" | "content" | "enquiries" | "site";
const adminLabels: Record<AdminPage, string> = {
  overview: "Loading organizer dashboard", events: "Loading organizer events", event: "Loading event editor", bookings: "Loading bookings",
  customers: "Loading customer records", customer: "Loading customer details", dining: "Loading dining requests",
  content: "Loading site content", enquiries: "Loading enquiries", site: "Loading site settings",
};

export function AdminPanelSkeleton({ page, heading = true }: { page: AdminPage; heading?: boolean }) {
  return <LoadingArea label={adminLabels[page]}>
    <div className="af-sk-stack">
      {heading && <div className="af-sk-stack"><Skeleton width="58%" className="af-sk-admin-heading" /><Skeleton width="63%" height={13} /></div>}
      {(page === "customers" || page === "bookings") && heading && <div className="af-panel af-sk-search"><Skeleton height={43} className="af-sk-input" /><Skeleton className="af-sk-button" /></div>}
      {(page === "overview" || page === "bookings" || page === "customer") && <div className="af-metrics">
        {[0, 1, 2, 3].map(index => <div key={index} className="af-panel af-sk-stack"><Skeleton width="76%" height={12} /><Skeleton width="42%" height={28} /></div>)}
      </div>}
      {(page === "event" || page === "site") ? <div className="af-panel af-sk-stack">
        <Skeleton width="42%" height={25} /><SkeletonFields count={1} /><Skeleton height={96} className="af-sk-input" />
        <div className="af-form-row"><SkeletonFields count={2} /><SkeletonFields count={2} /></div>
      </div> : page === "dining" ? <div className="af-stack"><PanelSkeleton /><PanelSkeleton /></div> :
        <div className="af-panel"><SkeletonRows count={5} /></div>}
    </div>
  </LoadingArea>;
}

export function AdminRouteSkeleton({ page }: { page: AdminPage }) {
  const current = page === "event" ? "events" : page === "customer" ? "customers" : page;
  return <AdminFrame current={current} canSignOut={false}><AdminPanelSkeleton page={page} /></AdminFrame>;
}

export function ManualBookingSkeleton() {
  return <LoadingArea label="Loading events for manual booking">
    <div className="af-workflow-split"><div className="af-stack"><PanelSkeleton fields={3} /><PanelSkeleton fields={1} /></div><PanelSkeleton fields={1} /></div>
  </LoadingArea>;
}
