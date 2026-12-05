"use client";

import { useMemo, useSyncExternalStore } from "react";
import { readReviewedRecord } from "@/lib/degree/overview";
import type { ReviewedRecord } from "@/lib/degree/record";

function subscribe(notify: () => void) {
  window.addEventListener("degreepath:record", notify);
  window.addEventListener("pageshow", notify);
  return () => {
    window.removeEventListener("degreepath:record", notify);
    window.removeEventListener("pageshow", notify);
  };
}
const snapshot = () => JSON.stringify(readReviewedRecord());
const serverSnapshot = () => "null";

export function useReviewedRecord(): ReviewedRecord | null {
  const raw = useSyncExternalStore(subscribe, snapshot, serverSnapshot);
  return useMemo(() => JSON.parse(raw) as ReviewedRecord | null, [raw]);
}
