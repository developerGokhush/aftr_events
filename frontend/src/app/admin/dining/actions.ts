"use server";

import { backendAction } from "@/utils/api";
import type { FormResult } from "@/shared/aftr-forms";

export async function decideDining(_: FormResult, form: FormData) {
  return backendAction("decide-dining", form);
}
