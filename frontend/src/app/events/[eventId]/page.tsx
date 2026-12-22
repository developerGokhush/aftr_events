import { cache } from "react";
import { notFound } from "next/navigation";
import { EventDetail } from "@/components/events/event-detail";
import { PublicLoadError, PublicShell } from "@/components/layout/site";
import { uuidPattern } from "@/shared/aftr-model";
import { backendRead } from "@/utils/api";
import { publicPageMetadata } from "@/utils/site-metadata";

export const dynamic = "force-dynamic";

type EventPageProps = { params: Promise<{ eventId: string }> };
const getDetail = cache((id: string) => backendRead("event", { id }).catch(() => ({ event: null, unavailable: true } as const)));

export async function generateMetadata({ params }: EventPageProps) {
  const { eventId } = await params;
  const detail = uuidPattern.test(eventId) ? await getDetail(eventId) : null;
  const event = detail?.event;
  if (!event) return { title: "Event details" };
  return publicPageMetadata(event.name, event.description?.trim() || `${event.name} in Hyderabad. View the event details on AFTR.HYD.`,
    event.images[0] ? { url: event.images[0], alt: `${event.name} event artwork` } : undefined);
}

export default async function EventPage({ params }: EventPageProps) {
  const { eventId } = await params;
  if (!uuidPattern.test(eventId)) notFound();
  const detail = await getDetail(eventId);
  if (detail.unavailable) return <PublicLoadError title="This event couldn’t load" href="/events" label="View experiences" />;
  if (!detail.event) notFound();
  return <PublicShell><EventDetail tickets={detail.tickets} inventoryError={detail.inventoryError} event={detail.event} /></PublicShell>;
}
