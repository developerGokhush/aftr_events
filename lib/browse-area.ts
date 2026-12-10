import { cookies } from "next/headers";
import { browseArea, locationCookie } from "./aftr-location";

export async function getBrowseArea() {
  return browseArea((await cookies()).get(locationCookie)?.value);
}
