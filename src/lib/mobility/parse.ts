import type { AddressMatch, Itinerary, Leg, Point } from "./types";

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
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null;
}

const transitModes = new Set([
  "TRANSIT", "TRAM", "SUBWAY", "FERRY", "AIRPLANE", "BUS", "COACH", "RAIL",
  "HIGHSPEED_RAIL", "LONG_DISTANCE", "NIGHT_RAIL", "REGIONAL_FAST_RAIL", "REGIONAL_RAIL",
  "METRO", "SUBURBAN", "CABLE_CAR", "FUNICULAR", "AERIAL_LIFT", "OTHER",
]);

function parseLeg(raw: unknown): Leg | null {
  const leg = record(raw);
  const mode = label(leg?.mode);
  const from = record(leg?.from);
  const to = record(leg?.to);
  if (!leg || !mode || (mode !== "WALK" && !transitModes.has(mode)) ||
      leg.cancelled === true || from?.cancelled === true || to?.cancelled === true) return null;
  const stops = Array.isArray(leg.intermediateStops) ? leg.intermediateStops : [];
  return {
    mode, walking: mode === "WALK",
    from: label(from?.name), to: label(to?.name),
    start: instant(leg.startTime), end: instant(leg.endTime), meters: nonnegative(leg.distance),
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
  const walkingMeters = walks.length && walks.every((leg) => leg.meters !== null)
    ? Math.round(walks.reduce((sum, leg) => sum + (leg.meters ?? 0), 0)) : null;
  const transfers = nonnegative(trip.transfers);
  return {
    departure, arrival, minutes: Math.ceil((Date.parse(arrival) - Date.parse(departure)) / 60_000),
    walkingMeters, transfers: transfers !== null && Number.isSafeInteger(transfers) ? transfers : null, legs,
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
