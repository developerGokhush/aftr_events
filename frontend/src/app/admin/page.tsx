import Link from "next/link";
import { Suspense } from "react";
import { ContentSwap } from "@/components/motion/content-swap";
import { AdminFrame, AdminHeading } from "@/components/admin/admin-shell";
import { LoginForm } from "@/components/admin/admin-forms";
import { AdminPanelSkeleton } from "@/components/ui/route-skeletons";
import { Wordmark } from "@/components/layout/wordmark";
import { getAdminSession } from "@/utils/auth/organizer-session";
import { LoadError } from "@/components/ui/states";
import { uuidPattern } from "@/shared/aftr-model";
import { Overview } from "@/views/admin/overview-panel";
import { EventsPanel } from "@/views/admin/events-panel";
import { BookingsPanel } from "@/views/admin/bookings-panel";
import { ContentPanel, SiteSettingsPanel } from "@/views/admin/content-panel";
import { EnquiriesPanel } from "@/views/admin/enquiries-panel";
import type { AdminParams } from "@/views/admin/admin-pagination";

export default async function AdminPage({ searchParams }: { searchParams: Promise<AdminParams> }) {
  const session = await getAdminSession();
  if (!session) return <AdminFrame current="overview" canSignOut={false}>
    <AdminHeading title="Organizer workspace" />
    <LoadError title="Organizer access couldn’t be checked" text="Try again to open the dashboard." />
  </AdminFrame>;
  if (!session.active) {
    const { configured } = session;
    return <main className="af-admin af-login af-admin-login"><div className="af-panel"><Link href="/" aria-label="AFTR home"><Wordmark /></Link><h1>Organizer login</h1><p>Sign in to manage AFTR operations.</p>
      {configured ? <LoginForm configured /> : <LoadError compact title="Organizer sign-in is unavailable" text="Contact the site administrator if this continues." />}</div></main>;
  }

  const query = await searchParams;
  const params = { ...query, edit: typeof query.edit === "string" && uuidPattern.test(query.edit) ? query.edit : undefined };
  const tabs = ["events", "bookings", "content", "enquiries", "site"] as const;
  const tab = tabs.find(item => item === params.tab) ?? "overview";
  return <AdminFrame current={tab}>
    <ContentSwap><Suspense fallback={<AdminPanelSkeleton page={tab === "content" && (params.edit || params.view === "new") ? "contentEditor" : tab} />}>
      <div className="af-admin-swap-panel af-stream-content" key={JSON.stringify([tab, params.kind, params.edit, params.view, params.event, params.cafe, params.page, params.q, params.source, params.status, params.notice])}>
        {tab === "overview" && <Overview />}
        {tab === "events" && <EventsPanel params={params} />}
        {tab === "bookings" && <BookingsPanel params={params} />}
        {tab === "content" && <ContentPanel params={params} />}
        {tab === "enquiries" && <EnquiriesPanel params={params} />}
        {tab === "site" && <SiteSettingsPanel />}
      </div>
    </Suspense></ContentSwap>
  </AdminFrame>;
}
