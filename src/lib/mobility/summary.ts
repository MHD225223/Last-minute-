import type { MobilitySummary } from "./types";

export const SUMMARY_TTL_MS = 30 * 60_000;
export const MOBILITY_CHANGE_EVENT = "pathpilot:mobility-change";

function keyFor(collegeId: string) {
  const id = collegeId.trim().toUpperCase();
  return /^[A-Z]{3}\d{2}$/.test(id) ? "pathpilot.mobility.v1." + id : null;
}

function metric(value: unknown) {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

function readSummary(value: unknown): MobilitySummary | null {
  if (!value || typeof value !== "object") return null;
  const trip = value as Partial<MobilitySummary>;
  if (
    typeof trip.minutes !== "number" || !metric(trip.minutes) || trip.minutes < 1 ||
    !(trip.walkingMeters === null || metric(trip.walkingMeters)) ||
    !(trip.transfers === null || metric(trip.transfers)) ||
    typeof trip.checkedAt !== "string"
  ) return null;
  const checked = Date.parse(trip.checkedAt);
  const age = Date.now() - checked;
  if (!Number.isFinite(age) || age < 0 || age >= SUMMARY_TTL_MS) return null;
  // Explicit allowlist. Itinerary details and locations must never enter storage.
  return {
    minutes: trip.minutes,
    walkingMeters: trip.walkingMeters ?? null,
    transfers: trip.transfers ?? null,
    checkedAt: new Date(checked).toISOString(),
  };
}

/** Last explicitly chosen transit trip for this college in this tab, for 30 minutes. */
export function getMobilitySummary(collegeId: string): MobilitySummary | null {
  const key = keyFor(collegeId);
  if (!key || typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(key);
    if (!raw) return null;
    const summary = readSummary(JSON.parse(raw));
    if (!summary) window.sessionStorage.removeItem(key);
    return summary;
  } catch {
    return null;
  }
}

export function chooseMobilitySummary(collegeId: string, trip: MobilitySummary): boolean {
  const key = keyFor(collegeId);
  const summary = readSummary(trip);
  if (!key || !summary || typeof window === "undefined") return false;
  try {
    window.sessionStorage.setItem(key, JSON.stringify(summary));
    window.dispatchEvent(new Event(MOBILITY_CHANGE_EVENT));
    return true;
  } catch {
    return false;
  }
}

export function clearMobilitySummary(collegeId: string): void {
  const key = keyFor(collegeId);
  if (!key || typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(key);
    window.dispatchEvent(new Event(MOBILITY_CHANGE_EVENT));
  } catch {
    // Session storage can be unavailable in private or embedded browsing.
  }
}
