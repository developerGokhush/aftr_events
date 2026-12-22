import "server-only";
import { cache } from "react";
import { backendRead } from "@/utils/api";

export const getCustomerSession = cache(() => backendRead("customer-session").catch(() => ({ customer: null, unavailable: true })));

export async function getVerifiedCustomer() {
  return (await getCustomerSession()).customer;
}
