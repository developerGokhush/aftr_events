import "server-only";
import { backendRead } from "@/utils/api";

export function getCustomerProfile() {
  return backendRead("profile").catch(() => ({ data: null, error: true }));
}
