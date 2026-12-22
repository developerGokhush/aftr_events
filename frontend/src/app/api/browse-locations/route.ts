import { getBrowseLocations } from "@/utils/location/browse-area";

export async function GET() {
  const { areas, unavailable } = await getBrowseLocations();
  return Response.json(unavailable ? { error: "Neighborhoods couldn’t load." } : { areas }, {
    status: unavailable ? 503 : 200,
    headers: { "Cache-Control": "private, no-store" },
  });
}
