import { backendHttp } from "@/utils/api";

export function POST(request: Request) {
  return backendHttp("checkout-quote", request);
}
