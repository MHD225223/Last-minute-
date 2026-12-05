import { describe, expect, it } from "vitest";
import { campuses, getCampus } from "./campuses";
import { parseAddresses, parseItineraries } from "./parse";
import { resolveTiming } from "./time";

// Selected fields from the public Grand Central to Baruch MOTIS v6 response
// checked December 5, 2026. This excerpt is used only by tests.
const start = "2026-12-05T07:12:00Z";
const end = "2026-12-05T07:24:00Z";
const walkIn = { mode: "WALK", from: { name: "START" }, to: { name: "LEXINGTON AV/E 42 ST" }, distance: 305 };
const bus = {
  mode: "BUS", from: { name: "LEXINGTON AV/E 42 ST" }, to: { name: "E 24 ST/LEXINGTON AV" },
  displayName: "M103", realTime: true, agencyName: "MTA New York City Transit",
  intermediateStops: [{ name: "LEXINGTON AV/E 40 ST" }],
};
const walkOut = { mode: "WALK", from: { name: "E 24 ST/LEXINGTON AV" }, to: { name: "END" }, distance: 160 };
const captured = { startTime: start, endTime: end, transfers: 0, legs: [walkIn, bus, walkOut] };
const read = (legs: unknown[]) => parseItineraries({ itineraries: [{ ...captured, legs }] }, start, false);

describe("MOTIS transit itineraries", () => {
  it("returns measured walking legs, board/alight stops, trip time and provider timing basis", () => {
    const [trip] = read(captured.legs);
    expect(trip).toMatchObject({ minutes: 12, walkingMeters: 465, transfers: 0 });
    expect(trip.legs[1]).toMatchObject({
      line: "M103", from: "LEXINGTON AV/E 42 ST", to: "E 24 ST/LEXINGTON AV",
      intermediateStops: ["LEXINGTON AV/E 40 ST"], realtime: true,
    });
  });
  it("leaves the total unknown if a walking segment is missing distance", () => {
    expect(read([{ mode: "WALK" }, bus, walkOut])[0]).toMatchObject({ walkingMeters: null, knownWalkingMeters: 160 });
    expect(read([{ mode: "WALK" }, bus])[0]).toMatchObject({ walkingMeters: null, knownWalkingMeters: null });
    expect(read([bus])[0]).toMatchObject({ walkingMeters: null, knownWalkingMeters: null });
    expect(read([{ ...walkIn, distance: 0 }, bus, { mode: "WALK" }])[0])
      .toMatchObject({ walkingMeters: null, knownWalkingMeters: 0 });
  });
  it("distinguishes zero, unknown and predicted service", () => {
    const [trip] = parseItineraries({ itineraries: [{ ...captured, transfers: undefined,
      legs: [{ ...walkIn, distance: 0 }, { ...bus, realTime: undefined }] }] }, start, false);
    expect(trip.walkingMeters).toBe(0);
    expect(trip.transfers).toBeNull();
    expect(trip.legs[1].realtime).toBeNull();
  });
  it("rejects walking-only, cancelled and partially unrecognized routes", () => {
    expect(read([walkIn, walkOut])).toEqual([]);
    expect(read([walkIn, { ...bus, cancelled: true }])).toEqual([]);
    expect(read([walkIn, { ...bus, to: { cancelled: true } }])).toEqual([]);
    expect(read([walkIn, bus, { mode: "CAR" }])).toEqual([]);
    expect(read([bus, null])).toEqual([]);
  });
  it("enforces the requested depart-after or arrive-by boundary", () => {
    const data = { itineraries: [captured] };
    expect(parseItineraries(data, end, false)).toEqual([]);
    expect(parseItineraries(data, start, true)).toEqual([]);
    expect(parseItineraries(data, end, true)).toHaveLength(1);
    expect(parseItineraries({ itineraries: [] }, start, false)).toEqual([]);
    expect(() => parseItineraries({}, start, false)).toThrow();
  });
});

// The first walk on the public Hunter → Baruch M103 itinerary, December 5, 2026.
// Removing fields below exercises the documented fallbacks on the same real path.
const hunterWalk = {
  mode: "WALK", from: { name: "START" }, to: { name: "LEXINGTON AV/E 70 ST" }, distance: 137,
  steps: [100, 6, 7, 24].map((distance) => ({ distance })),
  legGeometry: { points: "ywiwlAbnmalC~Yi`A??eBw@??mBqA??kKsG", precision: 6, length: 8 },
};
const forestHillsTransfer = {
  mode: "WALK", from: { name: "108 ST/QUEENS BLVD" }, to: { name: "Forest Hills-71 Av" },
  duration: 120, legGeometry: { points: "", precision: 6, length: 0 },
};

describe("walking distance evidence", () => {
  it("uses the provider leg distance first, then all steps, then the length along the mapped path", () => {
    const leg = (data: unknown) => read([data, bus])[0].legs[0];
    expect(leg(hunterWalk)).toMatchObject({ meters: 137, walkDistanceSource: "provider" });
    expect(leg({ ...hunterWalk, distance: undefined })).toMatchObject({ meters: 137, walkDistanceSource: "steps" });
    expect(leg({ ...hunterWalk, distance: undefined, steps: [{ distance: 100 }, {}] }))
      .toMatchObject({ meters: 138, walkDistanceSource: "geometry" });
    expect(leg({ ...hunterWalk, distance: undefined, steps: [] }))
      .toMatchObject({ meters: 138, walkDistanceSource: "geometry" });
    expect(leg({ ...hunterWalk, distance: 0 })).toMatchObject({ meters: 0, walkDistanceSource: "provider" });
  });
  it("keeps the Forest Hills transfer unknown and reports the Queens–Hunter subtotal", () => {
    const [trip] = read([{ mode: "WALK", distance: 568 }, { mode: "BUS", displayName: "Q64" },
      forestHillsTransfer, { mode: "SUBWAY", displayName: "E" }, { mode: "WALK", distance: 135 },
      { mode: "BUS", displayName: "M103" }, { mode: "WALK", distance: 309 }]);
    expect(trip).toMatchObject({ walkingMeters: null, knownWalkingMeters: 1012 });
    expect(trip.legs[2]).toMatchObject({ meters: null, walkDistanceSource: null });
    expect(read([hunterWalk, bus, walkOut])[0]).toMatchObject({ walkingMeters: 297, knownWalkingMeters: 297 });
  });
  it("does not use transit geometry, travel time, stop coordinates or incomplete step distances for walking", () => {
    const [trip] = read([{ ...forestHillsTransfer, from: { lat: 40.7200, lon: -73.8450 },
      to: { lat: 40.7210, lon: -73.8451 }, steps: [{ distance: 10 }, { distance: -1 }] },
      { ...bus, distance: 5000, legGeometry: hunterWalk.legGeometry }]);
    expect(trip).toMatchObject({ walkingMeters: null, knownWalkingMeters: null });
    expect(trip.legs[1].walkDistanceSource).toBeNull();
  });
  it.each([
    { points: "", precision: 6, length: 0 },
    { points: "??????", precision: 6, length: 3 },
    { points: "ywiwlAbnmalC~Yi`A", precision: 6, length: 2 },
    { points: "ywiwlAbnmalC~Yi`A??", precision: 6, length: 3 },
    { ...hunterWalk.legGeometry, points: hunterWalk.legGeometry.points.slice(0, -1) },
    { ...hunterWalk.legGeometry, points: hunterWalk.legGeometry.points + "??" },
    { ...hunterWalk.legGeometry, points: "!" + hunterWalk.legGeometry.points.slice(1) },
    { ...hunterWalk.legGeometry, precision: 3 },
    { ...hunterWalk.legGeometry, length: 50000 },
  ])("rejects empty, endpoint-only or malformed walking shapes (%j)", (legGeometry) => {
    expect(read([{ mode: "WALK", legGeometry }, bus])[0].walkingMeters).toBeNull();
  });
});

describe("NYC address and campus selection", () => {
  it("retains distinct borough matches for the student's choice", () => {
    const feature = (label: string, coordinates: number[]) => ({ geometry: { coordinates }, properties: { label } });
    const manhattan = feature("89 EAST 42 STREET, New York, NY, USA", [-73.977218, 40.752732]);
    const brooklyn = feature("89 EAST 42 STREET, Brooklyn, NY, USA", [-73.938077, 40.653871]);
    expect(parseAddresses({ features: [manhattan, brooklyn, manhattan, feature("Invalid", [0, 99])] }))
      .toEqual([{ label: manhattan.properties.label, lat: 40.752732, lon: -73.977218 },
        { label: brooklyn.properties.label, lat: 40.653871, lon: -73.938077 }]);
    expect(() => parseAddresses({})).toThrow();
  });
  it("maps exact CUNY institution IDs and scopes access guidance to named buildings", () => {
    expect(new Set(campuses.map((c) => c.id)).size).toBe(26);
    expect(getCampus(" htr01 ")?.access?.building).toMatch(/Main Library/);
    expect(getCampus("QNS01")?.access?.elevator).toBeNull();
    expect(getCampus("MED01")?.access).toBeUndefined();
    expect(getCampus("other")).toBeUndefined();
    for (const c of campuses) {
      expect(c.directions).toMatch(/^https:\/\//);
      if (c.access) expect(new URL(c.access.source).hostname).toMatch(/\.cuny\.edu$/);
    }
  });
});

describe("New York travel times", () => {
  const now = Date.parse("2026-12-05T07:12:12Z");
  it("rounds leave-now to the next minute and subtracts the classroom buffer only for arrivals", () => {
    expect(resolveTiming({ kind: "now" }, now).time).toBe("2026-12-05T07:13:00.000Z");
    expect(resolveTiming({ kind: "arrive", localTime: "2026-12-05T09:00", bufferMinutes: 15 }, now))
      .toEqual({ arriveBy: true, time: "2026-12-05T13:45:00.000Z" });
  });
  it("handles daylight saving time independently of the browser timezone", () => {
    expect(resolveTiming({ kind: "depart", localTime: "2026-06-01T09:00" }, Date.parse("2026-06-01T08:00Z")).time)
      .toBe("2026-06-01T13:00:00.000Z");
    expect(() => resolveTiming({ kind: "depart", localTime: "2026-03-08T02:30" }, Date.parse("2026-03-01"))).toThrow(/does not exist/);
    expect(() => resolveTiming({ kind: "depart", localTime: "2026-11-01T01:30" }, Date.parse("2026-10-28"))).toThrow(/twice/);
  });
  it("rejects invalid dates, times outside the search window and negative buffers", () => {
    expect(() => resolveTiming({ kind: "depart", localTime: "2026-02-30T09:00" }, now)).toThrow();
    expect(() => resolveTiming({ kind: "depart", localTime: "2028-01-01T09:00" }, now)).toThrow(/30 days/);
    expect(() => resolveTiming({ kind: "arrive", localTime: "2026-12-05T09:00", bufferMinutes: -1 }, now)).toThrow(/buffer/);
  });
});
