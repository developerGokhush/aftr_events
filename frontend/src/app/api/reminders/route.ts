import { backendHttp } from "@/utils/api";

export function GET(request: Request) {
  return backendHttp("reminders", request);
}

export function POST(request: Request) {
  return backendHttp("reminders", request);
}

export const maxDuration = 60;
