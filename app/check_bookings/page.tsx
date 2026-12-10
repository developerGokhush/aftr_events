import { redirect } from "next/navigation";

export default function LegacyCheckBookings() {
  redirect("/admin?tab=bookings");
}
