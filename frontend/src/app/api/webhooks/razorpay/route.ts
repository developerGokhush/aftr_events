import { forwardRazorpayWebhook } from "@/utils/api";

export function POST(request: Request) {
  return forwardRazorpayWebhook(request);
}
