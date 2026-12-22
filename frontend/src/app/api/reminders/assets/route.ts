import { backendHttp } from "@/utils/api";

export function POST(request: Request) {
  return backendHttp("reminder-assets", request);
}

export const maxDuration = 60;
