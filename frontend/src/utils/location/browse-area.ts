import { cookies } from "next/headers";
import { cache } from "react";
import { backendRead } from "@/utils/api";
import { browseArea, locationCookie } from "@/utils/location/areas";

export const getBrowseArea = cache(async () => {
  return browseArea((await cookies()).get(locationCookie)?.value);
});

export function getBrowseLocations() {
  return backendRead("browse-locations").catch(() => ({ areas: [], unavailable: true }));
}
