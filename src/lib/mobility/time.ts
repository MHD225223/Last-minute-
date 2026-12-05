import type { Timing } from "./types";

export const NYC_ZONE = "America/New_York";
const minute = 60_000;
const localFormatter = new Intl.DateTimeFormat("sv-SE", {
  timeZone: NYC_ZONE, year: "numeric", month: "2-digit", day: "2-digit",
  hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});
const stamp = new Intl.DateTimeFormat("en-US", {
  timeZone: NYC_ZONE, month: "short", day: "numeric", hour: "numeric",
  minute: "2-digit", timeZoneName: "short",
});
const clock = new Intl.DateTimeFormat("en-US", {
  timeZone: NYC_ZONE, hour: "numeric", minute: "2-digit", timeZoneName: "short",
});

export function nyTime(iso: string, includeDate = false) {
  return (includeDate ? stamp : clock).format(new Date(iso));
}

export class MobilityError extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}

export function resolveTiming(timing: Timing, now: number) {
  if (timing.kind === "now") {
    return { time: new Date(Math.ceil(now / minute) * minute).toISOString(), arriveBy: false };
  }
  const local = timing.localTime;
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(local)) {
    throw new MobilityError(400, "Enter a departure or arrival date and time in New York.");
  }
  // Round-trip both modern New York offsets. Invalid dates and spring gaps
  // have no match. A fall fold has two; do not silently pick the wrong train.
  const matches = ["-04:00", "-05:00"].map((offset) => Date.parse(local + ":00" + offset))
    .filter((ms) => Number.isFinite(ms) && localFormatter.format(ms).replace(" ", "T") === local);
  if (!matches.length) throw new MobilityError(400, "That local time does not exist in New York. Choose another time.");
  if (matches.length > 1) throw new MobilityError(400, "That hour occurs twice in New York. Choose a time outside the repeated hour.");
  const buffer = timing.kind === "arrive" ? timing.bufferMinutes : 0;
  if (!Number.isInteger(buffer) || buffer < 0 || buffer > 120) {
    throw new MobilityError(400, "Enter an arrival buffer of 0 to 120 minutes.");
  }
  const target = matches[0] - buffer * minute;
  if (target < now || matches[0] > now + 30 * 24 * 60 * minute) {
    throw new MobilityError(400, "Choose a time in the next 30 days, allowing for your arrival buffer.");
  }
  return { time: new Date(target).toISOString(), arriveBy: timing.kind === "arrive" };
}
