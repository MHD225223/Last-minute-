export interface Point {
  lat: number;
  lon: number;
}

export interface AddressMatch extends Point {
  label: string;
}

export type Origin =
  | { kind: "campus"; collegeId: string }
  | { kind: "address"; point: Point };

export type Timing =
  | { kind: "now" }
  | { kind: "depart"; localTime: string }
  | { kind: "arrive"; localTime: string; bufferMinutes: number };

export type MobilityRequest =
  | { action: "addresses"; consent: true; address: string }
  | {
      action: "plan";
      consent: true;
      origin: Origin;
      collegeId: string;
      timing: Timing;
      wheelchair: boolean;
    };

export interface MobilitySummary {
  minutes: number;
  walkingMeters: number | null;
  transfers: number | null;
  checkedAt: string;
}

export interface Leg {
  mode: string;
  walking: boolean;
  from: string | null;
  to: string | null;
  start: string | null;
  end: string | null;
  meters: number | null;
  walkDistanceSource: "provider" | "steps" | "geometry" | null;
  line: string | null;
  headsign: string | null;
  agency: string | null;
  realtime: boolean | null;
  intermediateStops: string[];
}

export interface Itinerary {
  departure: string;
  arrival: string;
  minutes: number;
  walkingMeters: number | null;
  knownWalkingMeters: number | null;
  transfers: number | null;
  legs: Leg[];
}

export interface TripPlan {
  kind: "plan";
  collegeId: string;
  checkedAt: string;
  requestedTime: string;
  arriveBy: boolean;
  wheelchair: boolean;
  emptyReason: "cancelled-walk" | "cancelled" | null;
  itineraries: Itinerary[];
}

export type MobilityResponse =
  | { kind: "addresses"; matches: AddressMatch[] }
  | TripPlan
  | { kind: "error"; message: string };
