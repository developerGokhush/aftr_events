import { backendHttp } from "@/utils/api";

export function GET(request: Request) {
  return backendHttp("organizer-options", request);
}
