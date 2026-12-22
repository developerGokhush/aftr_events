import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/", disallow: ["/account", "/passes", "/admin", "/scanner", "/create_booking", "/bookings", "/api/booking-pass", "/send-reminders", "/api/reminders"] } };
}
