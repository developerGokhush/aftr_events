import { backendHttp } from "@/utils/api";

export function POST(request: Request) {
  return backendHttp("scan-ticket", request);
}
