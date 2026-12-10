import { notFound } from "next/navigation";
import CheckoutForm from "@/components/CheckoutForm";
import { LoadError } from "@/components/aftr/states";
import { uuidPattern } from "@/lib/aftr-model";
import { getCustomerProfile } from "@/lib/customer-account";
import { getCustomerSession } from "@/lib/customer-auth";

export default async function CheckoutPage({ params }: { params: Promise<{ eventId: string }> }) {
  const [{ eventId }, { customer, unavailable }] = await Promise.all([params, getCustomerSession()]);
  if (!uuidPattern.test(eventId)) notFound();
  if (unavailable) return <main className="af-wrap af-section"><LoadError heading="h1" title="Checkout couldn’t load" text="We couldn’t check your sign-in status. Your ticket selection is still saved in this tab." /></main>;
  const profile = customer ? await getCustomerProfile(customer.id) : null;
  return <CheckoutForm key={`${eventId}:${customer?.id ?? "guest"}`} eventId={eventId} email={customer?.email}
    name={profile?.data?.display_name ?? ""} phone={profile?.data?.contact_phone ?? ""} profileUnavailable={Boolean(profile?.error)} />;
}
