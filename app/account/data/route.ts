import { aftrDb } from "@/lib/aftr-db";
import { getCustomerProfile } from "@/lib/customer-account";
import { getCustomerSession } from "@/lib/customer-auth";
import { customerLoginPath } from "@/lib/customer-paths";

type DataRow = { id: string };

async function allCustomerRows(load: (after?: string) => PromiseLike<{ data: DataRow[] | null; error: unknown }>) {
  const rows: DataRow[] = [];
  let cursor: string | undefined;
  for (;;) {
    const { data, error } = await load(cursor);
    if (error || !data) return null;
    if (!data.length) return rows;
    rows.push(...data);
    cursor = data[data.length - 1].id;
  }
}

export async function GET(request: Request) {
  const { customer, unavailable } = await getCustomerSession();
  const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
  if (unavailable) return Response.json({ error: "We couldn’t check your AFTR sign-in." }, { status: 503, headers });
  if (!customer) return Response.redirect(new URL(customerLoginPath("/account"), request.url), 303);
  const db = aftrDb();
  const [profile, eventBookings, cafePasses, diningBookings] = await Promise.all([
    getCustomerProfile(customer.id),
    allCustomerRows(after => {
      const query = db.rpc("aftr_account_bookings", { target_id: customer.id }).order("id").limit(500);
      return after ? query.gt("id", after) : query;
    }),
    allCustomerRows(after => {
      const query = db.from("aftr_offer_claims").select("id,offer_title,cafe_title,created_at,redeemed_at").eq("customer_id", customer.id).order("id").limit(500);
      return after ? query.gt("id", after) : query;
    }),
    allCustomerRows(after => {
      const query = db.from("aftr_dining_reservations").select("id,cafe_title,starts_at,guests,status,amount_due,paid_at,created_at").eq("customer_id", customer.id).order("id").limit(500);
      return after ? query.gt("id", after) : query;
    }),
  ]);
  if (profile.error || !profile.data || !eventBookings || !cafePasses || !diningBookings) {
    return Response.json({ error: "We couldn’t export your AFTR data." }, { status: 503, headers });
  }
  return new Response(JSON.stringify({ account: profile.data, eventBookings, cafePasses, diningBookings }, null, 2), {
    headers: { ...headers, "Content-Type": "application/json; charset=utf-8", "Content-Disposition": 'attachment; filename="aftr-account-data.json"' },
  });
}
