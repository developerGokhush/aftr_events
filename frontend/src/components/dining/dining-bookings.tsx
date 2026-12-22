import { Utensils } from "lucide-react";
import { diningStatusLabel, formatDiningDate, type DiningReservation } from "@/shared/aftr-dining";
import { money } from "@/shared/aftr-model";
import { DiningPaymentForm } from "@/components/dining/dining-forms";

export function DiningBookings({ bookings }: { bookings: DiningReservation[] }) {
  const now = new Date().getTime();
  return <ul className="af-dining-bookings">{bookings.map(booking => {
    const expired = Date.parse(booking.starts_at) <= now;
    return <li key={booking.id} className="af-panel af-stack">
      <div className="af-dining-card-heading">
        <span className="af-icon-block af-yellow"><Utensils size={18} aria-hidden="true" /></span>
        <div><h2>{booking.cafe_title}</h2><p>{formatDiningDate(booking.starts_at)} · {booking.guests} {booking.guests === 1 ? "guest" : "guests"}</p></div>
        <span className="af-admin-tag">{booking.status === "payment_due" && expired ? "Payment window ended" : diningStatusLabel[booking.status]}</span>
      </div>
      {booking.status === "requested" && <p>The organizer will confirm the table here.</p>}
      {booking.status === "payment_due" && <DiningPaymentForm id={booking.id} amount={booking.amount_due} expired={expired} />}
      {booking.paid_at && <p className="af-feedback">Paid {money(booking.amount_due / 100)}</p>}
    </li>;
  })}</ul>;
}
