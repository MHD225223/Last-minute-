import type { Meeting } from "../data/types";

/** Weekly local wall-clock meetings. UTC is used only for calendar-day arithmetic. */
export function meetingsConflict(a: Meeting, b: Meeting): boolean | undefined {
  if (a.weekday !== b.weekday) return false;
  const startDate = a.startDate > b.startDate ? a.startDate : b.startDate;
  const endDate = a.endDate < b.endDate ? a.endDate : b.endDate;
  if (startDate > endDate) return false;
  const start = new Date(`${startDate}T00:00:00Z`);
  const offset = (a.weekday - start.getUTCDay() + 7) % 7;
  start.setUTCDate(start.getUTCDate() + offset);
  if (start.toISOString().slice(0, 10) > endDate) return false;
  if (!a.start || !a.end || !b.start || !b.end) return undefined;
  return a.start < b.end && b.start < a.end;
}
