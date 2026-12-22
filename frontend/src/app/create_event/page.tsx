import { redirect } from "next/navigation";

export default function LegacyCreateEvent() {
  redirect("/admin/events/new");
}
