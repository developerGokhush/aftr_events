"use server";

import { cookies } from "next/headers";
import { browseArea, locationCookie } from "@/lib/aftr-location";

export async function setBrowseArea(value: string) {
  const area = browseArea(value);
  if (value && !area) return;
  const jar = await cookies();
  if (area) jar.set(locationCookie, area, { path: "/", maxAge: 60 * 60 * 24 * 180, httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" });
  else jar.delete(locationCookie);
}
