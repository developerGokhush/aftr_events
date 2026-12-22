import { notFound, redirect } from "next/navigation";
import CheckoutForm from "@/components/bookings/checkout-form";
import { LoadError } from "@/components/ui/states";
import { uuidPattern } from "@/shared/aftr-model";
import { getCustomerProfile } from "@/utils/account/customer-profile";
import { getCustomerSession } from "@/utils/auth/customer-session";
import { backendRead } from "@/utils/api";
import { customerLoginPath } from "@/shared/customer-paths";

export default async function CheckoutPage({ params, searchParams }: { params: Promise<{ eventId: string }>; searchParams: Promise<{ resume?: string }> }) {
  const [{ eventId }, { customer, unavailable }, query] = await Promise.all([params, getCustomerSession(), searchParams]);
  if (!uuidPattern.test(eventId)) notFound();
  if (unavailable) return <main className="af-wrap af-section"><LoadError heading="h1" title="Checkout couldn’t load" text="We couldn’t check your sign-in status. Your ticket selection is still saved in this tab." /></main>;
  const resume = query.resume === "1";
  if (resume && !customer) redirect(customerLoginPath(`/events/${eventId}/checkout?resume=1`));
  const [profile, cart] = customer ? await Promise.all([getCustomerProfile(), backendRead("checkout-cart", { eventId }).catch(() => ({ items: [], unavailable: true }))]) : [null, null];
  if (resume && cart?.unavailable) return <main className="af-wrap af-section"><LoadError heading="h1" title="Your saved booking couldn’t load" /></main>;
  return <CheckoutForm key={`${eventId}:${customer?.id ?? "guest"}:${resume}`} eventId={eventId} email={customer?.email}
    name={profile?.data?.display_name ?? ""} phone={profile?.data?.contact_phone ?? ""} profileUnavailable={Boolean(profile?.error)}
    customerId={customer?.id} savedCart={cart?.items[0]} resume={resume} cartUnavailable={cart?.unavailable} />;
}
