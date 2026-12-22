import type { DiningReservation } from "../aftr-dining";
import type { CustomerSignInResult, FormResult } from "../aftr-forms";
import type { defaultSite, EnquirySource, EnquiryStatus } from "../aftr-model";
import type { EventRecord, PublicEvent, SiteItem } from "../aftr-public-model";
import type { CartResult, CheckoutCoupon } from "../checkout-values";
import type { AvailableTicket } from "../ticket-availability";

type DataResult<T> = { data: T | null; count: number | null; error: { code: string } | null };
type CountResult = Pick<DataResult<never>, "count" | "error">;

export type OrganizerEnquiry = {
  id: string; kind: string; created_at: string; name: string; email: string; message: string;
  status: EnquiryStatus; source: EnquirySource | null;
  newsletter_consent_at?: string | null;
  newsletter_withdrawn_at?: string | null;
};

export type SessionCookie = {
  name: string;
  value: string;
  options?: { httpOnly: boolean; secure: boolean; sameSite: "lax" | "strict"; path: "/"; maxAge: number };
};

export type ActionResponse<T> = {
  data: T;
  cookies: SessionCookie[];
  refresh: [string, "page" | "layout" | null][];
  redirect?: string;
};

export type EventTicket = AvailableTicket & {
  price: number | string;
  description?: string;
  is_listed?: boolean;
  eventRemaining: number | null;
};

export type EventDetail = {
  id: string;
  name: string;
  date?: string | null;
  venue?: string | null;
  time?: string | null;
  description?: string | null;
  category?: string | null;
  host?: string | null;
  location: string;
  profile: string;
  email: string;
  phone: string;
  images: string[];
  highlights: string[];
  terms: string[];
  upcoming: boolean;
};

export type EventCoupon = CheckoutCoupon & { id: string; is_active: boolean };
type OrganizerEvent = EventRecord & { edited_at?: string | null; [column: string]: unknown };
type OrganizerTier = Pick<EventTicket, "id" | "name" | "description" | "price" | "ticket_limit" | "ticket_value" | "is_listed">;

export type CustomerProfile = {
  email: string;
  display_name: string | null;
  contact_phone: string | null;
  created_at: string;
  verified_at: string | null;
  last_sign_in_at: string | null;
};

type CustomerCounts = { booking_count: number; offer_count: number };
export type OrganizerCustomer = Pick<CustomerProfile, "email" | "created_at" | "verified_at" | "last_sign_in_at"> & CustomerCounts & { id: string };
export type BookingPass = {
  id: string;
  event_name: string | null;
  event_date: string | null;
  event_venue: string | null;
  checked_in: boolean;
  created_at: string;
};
export type CafePass = { id: string; created_at: string; offer_title: string; cafe_title: string; redeemed_at: string | null };

export type OrganizerBooking = {
  id: string;
  created_at: string;
  user_name: string;
  user_email: string;
  user_phone: string;
  payment_id: string;
  tickets: { name: string; quantity: number; price?: number }[];
};

type OfferPass = { status: "unavailable" } | { status: "sign-in" } | { status: "missing" } |
  { status: "ok"; offer: string; cafe: string; redeemed: boolean; saved: boolean; qr: string | null };

export type BrowseLocation = { name: string; upcomingEvents: number; pastEvents: number; cafes: number };

export type AftrReadResponses = {
  site: { settings: typeof defaultSite; unavailable: boolean };
  events: { events: PublicEvent[]; total: number; unavailable: boolean; inventoryUnavailable: boolean };
  content: { items: SiteItem[]; total: number; unavailable: boolean; area: string; localities: string[]; vibe: string; vibes: string[]; offers: SiteItem[] };
  "browse-locations": { areas: BrowseLocation[]; unavailable: boolean };
  "admin-session": { active: boolean; configured: boolean };
  "customer-session": { customer: { id: string; email: string } | null; unavailable: boolean };
  event: { event: EventDetail | null; tickets: EventTicket[]; inventoryError: boolean; unavailable: boolean };
  profile: DataResult<CustomerProfile>;
  account: readonly [DataResult<CustomerProfile>, DataResult<CustomerCounts>, CountResult, CountResult];
  passes: DataResult<(BookingPass | CafePass | DiningReservation)[]>;
  "checkout-cart": CartResult;
  "offer-pass": OfferPass;
  "organizer-overview": readonly [DataResult<EventRecord[]>, CountResult, CountResult, CountResult];
  "organizer-events": DataResult<(EventRecord & { edited_at: string | null })[]>;
  "organizer-event": readonly [DataResult<OrganizerEvent>, DataResult<OrganizerTier[]>, EventTicket[] | null, DataResult<EventCoupon[]>];
  "organizer-event-preview": AftrReadResponses["event"];
  "organizer-bookings": {
    events: { id: string; name: string }[] | null;
    eventsError: boolean;
    eventId?: string;
    bookings: OrganizerBooking[];
    listError: boolean;
    scanned: string[] | null;
    total?: number | null;
    failed: boolean;
    metrics: { sold: number; scannedTickets: number | null } | null;
    paymentReview?: { orderId: string; paymentId: string; email: string; amount: number; reviewedAt: string }[] | null;
  };
  "organizer-collected": { amount: number | null; estimated: boolean; incomplete: boolean } | null;
  "organizer-content": readonly [DataResult<SiteItem[]>, DataResult<SiteItem[]>];
  "organizer-claims": readonly [CountResult, CountResult];
  "organizer-enquiries": DataResult<OrganizerEnquiry[]> & { totals?: Record<EnquiryStatus, number> };
  "organizer-customers": DataResult<OrganizerCustomer[]>;
  "organizer-customer": readonly [DataResult<OrganizerCustomer>, DataResult<(BookingPass | CafePass)[]>];
  "organizer-dining": DataResult<(DiningReservation & { customer_email: string })[]>;
};

export type AftrActionResponses = {
  "organizer-sign-in": FormResult;
  "organizer-sign-out": void;
  "customer-sign-in": CustomerSignInResult;
  "customer-sign-out": void;
  "customer-sign-out-everywhere": FormResult;
  "save-profile": FormResult;
  "save-checkout-profile": FormResult & { sessionChanged?: boolean };
  "unsubscribe-newsletter": FormResult;
  "change-checkout-email": void;
  "save-event": FormResult;
  "manage-event-listing": FormResult;
  "save-coupon": FormResult;
  "save-site": FormResult;
  "save-content": FormResult;
  "manage-cafe-listing": FormResult;
  "manage-content-listing": FormResult;
  "reorder-content": FormResult;
  "update-enquiry": FormResult;
  "redeem-offer": FormResult;
  "submit-enquiry": FormResult;
  "claim-offer": FormResult;
  "save-offer": FormResult;
  "request-dining": FormResult;
  "manage-dining-payment": FormResult;
  "decide-dining": FormResult;
};

export type AftrHttpOperation = "account-data" | "booking-pass" | "checkout-cart" | "checkout-quote" | "confirm-booking" |
  "create-order" | "organizer-options" | "reminder-assets" | "reminders" | "scan-ticket";
