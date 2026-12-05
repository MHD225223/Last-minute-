import type { AddressMatch, Itinerary, Leg, Point } from "./types";
import { walkingGeometryMeters } from "./walking-geometry";

export function record(value: unknown): Record<string, unknown> | undefined {
  if (typeof value === "object" && value !== null && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
}

export function nycPoint(lat: unknown, lon: unknown): Point | null {
  return typeof lat === "number" && lat >= 40.49 && lat <= 40.92 &&
    typeof lon === "number" && lon >= -74.27 && lon <= -73.68 ? { lat, lon } : null;
}

function label(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim().slice(0, 200) : null;
}

export function parseAddresses(payload: unknown): AddressMatch[] {
  const features = record(payload)?.features;
  if (!Array.isArray(features)) throw new Error("Unreadable address response");
  const matches: AddressMatch[] = [];
  for (const feature of features.slice(0, 4)) {
    const item = record(feature);
    const coordinates = record(item?.geometry)?.coordinates;
    const point = Array.isArray(coordinates) && nycPoint(coordinates[1], coordinates[0]);
    const name = label(record(item?.properties)?.label);
    if (point && name && !matches.some((m) => m.lat === point.lat && m.lon === point.lon)) {
      matches.push({ label: name, ...point });
    }
  }
  return matches;
}

function instant(value: unknown): string | null {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/.test(value)) return null;
  const time = Date.parse(value);
  return Number.isFinite(time) ? new Date(time).toISOString() : null;
}

function nonnegative(value: unknown): number | null {
  return typeof value === "number" && value >= 0 && value <= Number.MAX_SAFE_INTEGER ? value : null;
}

function legDistance(leg: Record<string, unknown>, walking: boolean): Pick<Leg, "meters" | "walkDistanceSource"> {
  const reported = nonnegative(leg.distance);
  if (!walking || reported !== null) {
    return { meters: reported, walkDistanceSource: walking ? "provider" : null };
  }
  if (Array.isArray(leg.steps) && leg.steps.length > 0 && leg.steps.length <= 10_000) {
    const distances = leg.steps.map((step) => nonnegative(record(step)?.distance));
    if (distances.every((distance) => distance !== null)) {
      const sum = distances.reduce((total, distance) => total + distance, 0);
      if (sum > 0 && nonnegative(sum) !== null) return { meters: sum, walkDistanceSource: "steps" };
    }
  }
  const meters = walkingGeometryMeters(record(leg.legGeometry));
  return { meters, walkDistanceSource: meters === null ? null : "geometry" };
}

const transitModes = new Set([
  "TRANSIT", "TRAM", "SUBWAY", "FERRY", "AIRPLANE", "BUS", "COACH", "RAIL",
  "HIGHSPEED_RAIL", "LONG_DISTANCE", "NIGHT_RAIL", "REGIONAL_FAST_RAIL", "REGIONAL_RAIL",
  "METRO", "SUBURBAN", "CABLE_CAR", "FUNICULAR", "AERIAL_LIFT", "OTHER",
]);

function cancelledLeg(leg: Record<string, unknown> | undefined): boolean {
  return leg?.cancelled === true || record(leg?.from)?.cancelled === true || record(leg?.to)?.cancelled === true;
}

export function cancelledPlanReason(payload: unknown): "cancelled-walk" | "cancelled" | null {
  const journeys = record(payload)?.itineraries;
  if (!Array.isArray(journeys) || !journeys.length) return null;
  let allHaveCancelledWalk = true;
  for (const raw of journeys) {
    const trip = record(raw);
    const flagged = Array.isArray(trip?.legs) ? trip.legs.map(record).filter(cancelledLeg) : [];
    if (flagged.some((leg) => leg?.mode === "WALK")) continue;
    if (trip?.cancelled !== true && !flagged.length) return null;
    allHaveCancelledWalk = false;
  }
  return allHaveCancelledWalk ? "cancelled-walk" : "cancelled";
}

function parseLeg(raw: unknown): Leg | null {
  const leg = record(raw);
  const mode = label(leg?.mode);
  const from = record(leg?.from);
  const to = record(leg?.to);
  if (!leg || !mode || (mode !== "WALK" && !transitModes.has(mode)) || cancelledLeg(leg)) return null;
  const stops = Array.isArray(leg.intermediateStops) ? leg.intermediateStops : [];
  return {
    mode, walking: mode === "WALK",
    from: label(from?.name), to: label(to?.name),
    start: instant(leg.startTime), end: instant(leg.endTime), ...legDistance(leg, mode === "WALK"),
    line: label(leg.routeShortName) ?? label(leg.displayName) ?? label(leg.routeLongName),
    headsign: label(leg.headsign), agency: label(leg.agencyName),
    realtime: leg.realTime === true ? true : leg.realTime === false && leg.scheduled !== false ? false : null,
    intermediateStops: stops.slice(0, 100).flatMap((rawStop) => {
      const stop = record(rawStop);
      const name = label(stop?.name);
      return name && stop?.cancelled !== true ? [name] : [];
    }),
  };
}

function itinerary(raw: unknown): Itinerary | null {
  const trip = record(raw);
  const departure = instant(trip?.startTime);
  const arrival = instant(trip?.endTime);
  if (!departure || !arrival || arrival <= departure || trip?.cancelled === true ||
      !Array.isArray(trip?.legs) || !trip.legs.length || trip.legs.length > 40) return null;
  const legs: Leg[] = [];
  for (const rawLeg of trip.legs) {
    const leg = parseLeg(rawLeg);
    if (!leg) return null;
    legs.push(leg);
  }
  if (!legs.some((leg) => !leg.walking)) return null;
  const walks = legs.filter((leg) => leg.walking);
  const measured = walks.map((leg) => leg.meters).filter((meters) => meters !== null);
  const knownWalkingMeters = measured.length ? nonnegative(Math.round(measured.reduce((sum, meters) => sum + meters, 0))) : null;
  const walkingMeters = measured.length === walks.length ? knownWalkingMeters : null;
  const transfers = nonnegative(trip.transfers);
  return {
    departure, arrival, minutes: Math.ceil((Date.parse(arrival) - Date.parse(departure)) / 60_000),
    walkingMeters, knownWalkingMeters, transfers: transfers !== null && Number.isSafeInteger(transfers) ? transfers : null, legs,
  };
}

export function parseItineraries(payload: unknown, requested: string, arriveBy: boolean): Itinerary[] {
  const journeys = record(payload)?.itineraries;
  if (!Array.isArray(journeys)) throw new Error("Unreadable itinerary response");
  const trips: Itinerary[] = [];
  const cutoff = Date.parse(requested);
  for (const raw of journeys.slice(0, 20)) {
    const trip = itinerary(raw);
    if (trip && (arriveBy ? Date.parse(trip.arrival) <= cutoff : Date.parse(trip.departure) >= cutoff)) trips.push(trip);
    if (trips.length === 3) break;
  }
  return trips;
}
