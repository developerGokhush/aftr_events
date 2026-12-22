import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { backendRead } from "@/utils/api";

export const getAdminSession = cache(async () => {
  await connection();
  return backendRead("admin-session").catch(() => null);
});

export async function requireAdmin() {
  const session = await getAdminSession();
  if (!session) throw new Error("Organizer session unavailable.");
  if (!session.active) redirect("/admin");
}
