import { getCampus } from "./campuses";
import { cancelledPlanReason, nycPoint, parseAddresses, parseItineraries, record } from "./parse";
import { MobilityError, resolveTiming } from "./time";
import type { MobilityResponse, Timing } from "./types";

const contact = "https://github.com/MHD225223/Last-minute-";
const dayMs = 86_400_000;

// The public instance permits light prototype testing. Deployment opt-in is
// for eligible open-source, noncommercial projects (transitous.org/api/).
export function transitousEnabled(): boolean {
  if (process.env.MOBILITY_TRANSITOUS_ENABLED !== undefined) {
    return process.env.MOBILITY_TRANSITOUS_ENABLED === "true";
  }
  return process.env.NODE_ENV === "development";
}

// Keep only request times. This per-process budget covers both services.
const requests: number[] = [];
let active = 0;
function reserve() {
  const now = Date.now();
  while (requests.length && requests[0] <= now - dayMs) requests.shift();
  if (active >= 4 || requests.length >= 500 || (requests.at(-20) ?? 0) > now - 60_000) {
    throw new MobilityError(429, "The trip planner is busy. Try again later or use the official directions.");
  }
  requests.push(now);
  active += 1;
}

export async function boundedJson(source: Request | Response, limit: number): Promise<unknown> {
  if (!source.body) throw new SyntaxError("Missing body");
  if (Number(source.headers.get("content-length")) > limit) {
    await source.body.cancel();
    throw new RangeError("Body size");
  }
  const reader = source.body.getReader();
  const decoder = new TextDecoder();
  let bytes = 0;
  let text = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > limit) {
        await reader.cancel();
        throw new RangeError("Body size");
      }
      text += decoder.decode(value, { stream: true });
    }
    return JSON.parse(text + decoder.decode());
  } finally {
    reader.releaseLock();
  }
}

async function readProvider(url: URL, byteLimit: number, clientSignal: AbortSignal) {
  reserve();
  try {
    const res = await fetch(url, {
      cache: "no-store", redirect: "error", credentials: "omit",
      headers: { Accept: "application/json", "User-Agent": "DegreePathCopilot/0.1 (" + contact + ")" },
      signal: AbortSignal.any([clientSignal, AbortSignal.timeout(10_000)]),
    });
    if (res.status === 429) throw new MobilityError(429, "The provider has paused requests. Try again later or open the official directions.");
    if (!res.ok || !res.headers.get("content-type")?.includes("json")) throw new Error("Provider response");
    return await boundedJson(res, byteLimit);
  } finally {
    active -= 1;
  }
}

function readTiming(raw: unknown): Timing {
  const timing = record(raw);
  if (timing?.kind === "now") return { kind: "now" };
  if (typeof timing?.localTime === "string") {
    if (timing.kind === "depart") return { kind: "depart", localTime: timing.localTime };
    if (timing.kind === "arrive" && typeof timing.bufferMinutes === "number") {
      return { kind: "arrive", localTime: timing.localTime, bufferMinutes: timing.bufferMinutes };
    }
  }
  throw new MobilityError(400, "Choose when you want to travel.");
}

export async function handleMobility(raw: unknown, signal: AbortSignal): Promise<MobilityResponse> {
  const input = record(raw);
  if (input?.consent !== true) throw new MobilityError(403, "Allow the trip lookup before sending it.");
  if (!transitousEnabled()) throw new MobilityError(503, "In-app routing is unavailable. Use the campus directions or the MTA trip planner.");
  if (input.action === "addresses") {
    const address = typeof input.address === "string" ? input.address.trim() : "";
    if (address.length < 4 || address.length > 160 || /[\u0000-\u001f]/.test(address)) {
      throw new MobilityError(400, "Enter a New York City street address of 4 to 160 characters.");
    }
    const url = new URL("https://geosearch.planninglabs.nyc/v2/search");
    url.search = new URLSearchParams({ text: address, size: "4" }).toString();
    return { kind: "addresses", matches: parseAddresses(await readProvider(url, 64_000, signal)) };
  }
  if (input.action !== "plan" || typeof input.collegeId !== "string" || typeof input.wheelchair !== "boolean") {
    throw new MobilityError(400, "Choose a destination campus and transit preferences.");
  }
  const destination = getCampus(input.collegeId);
  if (!destination) throw new MobilityError(400, "Choose a listed destination campus.");
  const origin = record(input.origin);
  const coords = record(origin?.point);
  const start = origin?.kind === "campus" && typeof origin.collegeId === "string"
    ? getCampus(origin.collegeId)
    : origin?.kind === "address" && nycPoint(coords?.lat, coords?.lon);
  if (!start) throw new MobilityError(400, "Choose a starting campus or confirm an NYC address match.");
  if (start.lat === destination.lat && start.lon === destination.lon) {
    throw new MobilityError(400, "Both locations use the same campus point. Check the campus map for building-to-building directions.");
  }
  const { time, arriveBy } = resolveTiming(readTiming(input.timing), Date.now());
  const url = new URL("https://api.transitous.org/api/v6/plan");
  url.search = new URLSearchParams({
    fromPlace: [start.lat, start.lon].join(","), toPlace: [destination.lat, destination.lon].join(","),
    time, arriveBy: String(arriveBy), pedestrianProfile: input.wheelchair ? "WHEELCHAIR" : "FOOT",
    useRoutedTransfers: "true", directModes: "", detailedTransfers: "true",
    numItineraries: "2", maxItineraries: "3", searchWindow: "1800",
  }).toString();
  const payload = await readProvider(url, 1_000_000, signal);
  const itineraries = parseItineraries(payload, time, arriveBy);
  return {
    kind: "plan", collegeId: destination.id, arriveBy, requestedTime: time, wheelchair: input.wheelchair,
    checkedAt: new Date().toISOString(), itineraries,
    emptyReason: itineraries.length ? null : cancelledPlanReason(payload),
  };
}
