import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, BadgeCheck, Coffee, Database, LogOut, MapPin, ShieldCheck, Ticket, UserRound, Utensils } from "lucide-react";
import { CustomerGlobalSignOut, CustomerLocationForm, CustomerProfileForm } from "@/components/aftr/customer-account-forms";
import { CustomerBanner } from "@/components/aftr/customer-banner";
import { PublicLoadError, PublicShell } from "@/components/aftr/site";
import { LoadError } from "@/components/aftr/states";
import { AccountDataDownload } from "@/components/aftr/account-data-download";
import { aftrDb } from "@/lib/aftr-db";
import { getBrowseArea } from "@/lib/browse-area";
import { getCustomerProfile } from "@/lib/customer-account";
import { getCustomerSession } from "@/lib/customer-auth";
import { customerLoginPath } from "@/lib/customer-paths";
import { signOutCustomer } from "@/app/passes/actions";

export const metadata = { title: "Your account", robots: { index: false, follow: false } };

const date = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });
const number = new Intl.NumberFormat("en-IN");

export default async function AccountPage() {
  const { customer, unavailable } = await getCustomerSession();
  if (unavailable) return <PublicLoadError title="Your account couldn’t load" />;
  if (!customer) redirect(customerLoginPath("/account"));
  const db = aftrDb();
  const [profile, counts, dining, sessions, area] = await Promise.all([
    getCustomerProfile(customer.id),
    db.rpc("aftr_admin_customers", { search_text: null, target_id: customer.id }).select("booking_count,offer_count")
      .maybeSingle<{ booking_count: number; offer_count: number }>(),
    db.from("aftr_dining_reservations").select("id", { head: true, count: "exact" }).eq("customer_id", customer.id),
    db.from("aftr_customer_sessions").select("customer_id", { head: true, count: "exact" }).eq("customer_id", customer.id).gt("expires_at", new Date().toISOString()),
    getBrowseArea(),
  ]);
  const activity = [
    { label: "Event bookings", href: "/passes", count: counts.data?.booking_count, icon: Ticket },
    { label: "Café passes", href: "/passes?view=offers", count: counts.data?.offer_count, icon: Coffee },
    { label: "Dining bookings", href: "/passes?view=dining", count: dining.count, icon: Utensils },
  ];

  return <PublicShell><main>
    <CustomerBanner title="Your account" text="Manage your profile, browsing preferences and sign-in." icon={<UserRound />}>
      <Link className="af-button af-lime af-button-small" href="/passes"><Ticket size={16} /> My Passes <ArrowRight size={15} /></Link>
    </CustomerBanner>
    <div className="af-wrap af-customer-content af-account-layout">
      <nav className="af-account-sidebar" aria-label="Account sections">
        <a href="#profile"><UserRound size={17} /> Profile</a>
        <a href="#preferences"><MapPin size={17} /> Preferences</a>
        <a href="#data"><Database size={17} /> Your data</a>
        <a href="#security"><ShieldCheck size={17} /> Security</a>
      </nav>
      <div className="af-account-settings">
        <section className="af-panel af-settings-card" id="profile" aria-labelledby="account-profile-title">
          <div className="af-settings-heading"><span className="af-icon-block af-lime"><UserRound size={20} aria-hidden="true" /></span><h2 id="account-profile-title">Profile</h2></div>
          <div className="af-profile-identity"><div><span className="af-overline">Sign-in email</span><strong>{customer.email}</strong></div><span className="af-status-pill"><BadgeCheck size={15} /> Verified</span></div>
          <p>Your bookings follow this email address.</p>
          {profile.data ? <CustomerProfileForm name={profile.data.display_name ?? ""} phone={profile.data.contact_phone ?? ""} /> :
            <LoadError compact title="Your profile settings couldn’t load" />}
        </section>

        <section className="af-panel af-settings-card" id="preferences" aria-labelledby="account-preferences-title">
          <div className="af-settings-heading"><span className="af-icon-block af-yellow"><MapPin size={20} aria-hidden="true" /></span><h2 id="account-preferences-title">Browsing preferences</h2></div>
          <p>Use this location to filter events and cafés in this browser.</p>
          <CustomerLocationForm area={area} />
        </section>

        <section className="af-panel af-settings-card" id="data" aria-labelledby="account-data-title">
          <div className="af-settings-heading"><span className="af-icon-block af-lilac"><Database size={20} aria-hidden="true" /></span><h2 id="account-data-title">Your data</h2></div>
          <ul className="af-account-activity">{activity.map(({ label, href, count, icon: Icon }) => <li key={href}><Link href={href} prefetch={false}><Icon size={17} aria-hidden="true" /><span>{label}</span><strong>{count == null ? "—" : number.format(count)}</strong><ArrowRight size={15} aria-hidden="true" /></Link></li>)}</ul>
          {(counts.error || dining.error) && <LoadError compact title="Some activity counts couldn’t load" />}
          <p>Download a JSON copy of your profile, event bookings, café passes and dining reservations.</p>
          <AccountDataDownload />
        </section>

        <section className="af-panel af-settings-card" id="security" aria-labelledby="account-security-title">
          <div className="af-settings-heading"><span className="af-icon-block af-lime"><ShieldCheck size={20} aria-hidden="true" /></span><h2 id="account-security-title">Sign-in & security</h2></div>
          <dl className="af-account-facts">
            <div><dt>Sign-in method</dt><dd>Email one-time code</dd></div>
            {profile.data?.created_at && <div><dt>Account created</dt><dd>{date.format(new Date(profile.data.created_at))}</dd></div>}
            {profile.data?.last_sign_in_at && <div><dt>Last sign-in</dt><dd>{date.format(new Date(profile.data.last_sign_in_at))}</dd></div>}
            <div><dt>Active sessions</dt><dd>{sessions.count == null ? "Unavailable" : number.format(sessions.count)}</dd></div>
          </dl>
          {sessions.error && <LoadError compact title="Active sessions couldn’t load" />}
          <div className="af-account-security-actions">
            <form action={signOutCustomer}><button className="af-button af-black"><LogOut size={16} /> Sign out</button></form>
            <CustomerGlobalSignOut />
          </div>
        </section>
      </div>
    </div>
  </main></PublicShell>;
}
