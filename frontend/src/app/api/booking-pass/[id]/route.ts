import { backendHttp } from "@/utils/api";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return backendHttp("booking-pass", request, { id });
}
