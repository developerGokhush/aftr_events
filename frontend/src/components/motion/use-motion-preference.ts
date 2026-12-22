"use client";

import { useSyncExternalStore } from "react";
import { motionQuery } from "./tokens";

function subscribe(update: () => void) {
  const query = window.matchMedia(motionQuery);
  query.addEventListener("change", update);
  return () => query.removeEventListener("change", update);
}

export function useMotionPreference() {
  return useSyncExternalStore(subscribe, () => window.matchMedia(motionQuery).matches, () => false);
}
