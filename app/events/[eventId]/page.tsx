import { notFound } from "next/navigation";
import { EventDetail } from "@/components/aftr/event-detail";
import { PublicLoadError, PublicShell } from "@/components/aftr/site";
import { lines, publicUrl, uuidPattern } from "@/lib/aftr-model";
import { isUpcoming, type EventRecord } from "@/lib/aftr-public";
import { loadTicketAvailability } from "@/lib/load-ticket-availability";
import { supabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export default async function EventPage({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  if (!uuidPattern.test(eventId)) notFound();
  const { data: event, error } = await supabase.from("events").select("*").eq("id", eventId).maybeSingle();
  if (error) return <PublicLoadError title="This event couldn’t load" href="/events" label="View experiences" />;
  if (!event || event.publication_status === "draft") notFound();

  const upcoming = isUpcoming(event as EventRecord);
  let tickets: Awaited<ReturnType<typeof loadTicketAvailability>> = [];
  let inventoryError = false;
  if (upcoming) {
    try {
      tickets = await loadTicketAvailability([eventId]);
    } catch (error) {
      console.error("AFTR event inventory:", error);
      inventoryError = true;
    }
  }
  let contact = event.contact_host ?? event.contact_us ?? {};
  if (typeof contact === "string") {
    try { contact = JSON.parse(contact) ?? {}; } catch { contact = {}; }
  }
  const images = lines(event.image_urls).map(publicUrl).filter(Boolean);
  return <PublicShell><EventDetail tickets={tickets} inventoryError={inventoryError} event={{
    id: event.id, name: event.name, date: event.date, time: event.time, venue: event.venue, description: event.description,
    host: event.event_host, profile: publicUrl(event.host_user ?? event.hostUser), location: publicUrl(event.location),
    images: images.length ? images : ["/aftr/city-nights.jpg"], highlights: lines(event.expectations), terms: lines(event.terms_conditions),
    category: event.category, upcoming, email: typeof contact.email === "string" ? contact.email : "",
    phone: typeof (contact.phone ?? contact.mobile) === "string" ? contact.phone ?? contact.mobile : "",
  }} /></PublicShell>;
}
