"use server";

import { cookies } from "next/headers";
import { browseArea, locationCookie } from "@/utils/location/areas";
import { getBrowseLocations } from "@/utils/location/browse-area";
import type { FormResult } from "@/shared/aftr-forms";

export async function setBrowseArea(value: unknown): Promise<FormResult> {
  const area = browseArea(value);
  if (value !== "") {
    if (!area) return { error: "Choose a listed neighborhood." };
    const { areas, unavailable } = await getBrowseLocations();
    if (unavailable) return { error: "Neighborhoods couldn’t be verified. Please try again." };
    if (!areas.some(option => option.name === area)) return { error: "This neighborhood is no longer listed. Choose another one." };
  }
  const jar = await cookies();
  if (area) jar.set(locationCookie, area, { path: "/", maxAge: 60 * 60 * 24 * 180, httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" });
  else jar.delete(locationCookie);
  return { message: "Location saved for this browser." };
}
