import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "./route";
import { transitousEnabled } from "@/lib/mobility/service";

const url = "http://localhost/api/mobility";
const liveFetch = vi.fn<typeof fetch>();
const plan = { consent: true, action: "plan", origin: { kind: "campus", collegeId: "BMC01" },
  collegeId: "QNS01", timing: { kind: "now" }, wheelchair: false };
const departure = "2026-12-05T08:13:00Z";
const parkchester = {
  mode: "WALK", from: { name: "HUGH J GRANT CIR/CROSS BRONX SERVICE RD" }, to: { name: "Parkchester" },
  duration: 120, legGeometry: { points: "", precision: 6, length: 0 },
};
const queensTrip = { startTime: departure, endTime: "2026-12-05T09:42:00Z", transfers: 1,
  legs: [{ mode: "WALK", distance: 672 }, { mode: "BUS", displayName: "Q44-SBS" }, parkchester,
    { mode: "SUBWAY", displayName: "6" }, { mode: "WALK", distance: 85 }] };
function post(body: unknown) {
  return POST(new Request(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }));
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-05T07:55:00Z"));
  liveFetch.mockReset();
  vi.stubGlobal("fetch", liveFetch);
  vi.stubEnv("MOBILITY_TRANSITOUS_ENABLED", "true");
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.useRealTimers(); });

describe("POST /api/mobility", () => {
  it("requires explicit consent and rejects cross-site requests before any upstream call", async () => {
    expect((await post({ ...plan, consent: false })).status).toBe(403);
    expect((await post({ action: "addresses", address: "unshared address" })).status).toBe(403);
    const res = await POST(new Request(url, { method: "POST", headers: { Origin: "https://example.net",
      "Content-Type": "application/json" }, body: JSON.stringify(plan) }));
    expect(res.status).toBe(403);
    expect(liveFetch).not.toHaveBeenCalled();
  });
  it.each([
    ["localhost:3014", "http://localhost:3014"],
    ["127.0.0.1:3014", "http://127.0.0.1:3014"],
    ["[::1]:3014", "http://[::1]:3014"],
  ])("accepts the actual request Host %s without browser metadata", async (host, origin) => {
    liveFetch.mockResolvedValue(Response.json({ itineraries: [queensTrip] }));
    const res = await POST(new Request("http://localhost:3014/api/mobility", { method: "POST",
      headers: { Origin: origin, Host: host, "Content-Type": "application/json" }, body: JSON.stringify(plan) }));
    expect(res.status).toBe(200);
    expect(liveFetch).toHaveBeenCalledOnce();
  });
  it.each([
    ["127.0.0.1:3014", "http://outside.example"],
    ["127.0.0.1:3014", "http://localhost:3014"],
    ["127.0.0.1:3014", "http://127.0.0.1:3015"],
    ["127.0.0.1:3014", "https://127.0.0.1:3014"],
    ["127.0.0.1:3014", "http://outside.example@127.0.0.1:3014"],
    ["127.0.0.1:3014", "http://127.0.0.1:3014/path"],
    ["127.0.0.1:3014", "null"],
    ["127.0.0.1:3014/path", "http://127.0.0.1:3014"],
    ["[::1", "http://localhost:3014"],
  ])("rejects invalid or mismatched Host %s and Origin %s", async (host, origin) => {
    const res = await POST(new Request("http://localhost:3014/api/mobility", { method: "POST",
      headers: { Origin: origin, Host: host, "Sec-Fetch-Site": "same-origin",
        "X-Forwarded-Host": "outside.example", "Content-Type": "application/json" }, body: JSON.stringify(plan) }));
    expect(res.status).toBe(403);
    expect(liveFetch).not.toHaveBeenCalled();
  });
  it("accepts light local development and requires deployment opt-in", async () => {
    vi.stubEnv("MOBILITY_TRANSITOUS_ENABLED", undefined);
    vi.stubEnv("NODE_ENV", "development");
    expect(transitousEnabled()).toBe(true);
    vi.stubEnv("NODE_ENV", "production");
    expect((await post(plan)).status).toBe(503);
    expect(liveFetch).not.toHaveBeenCalled();
    vi.stubEnv("MOBILITY_TRANSITOUS_ENABLED", "true");
    expect(transitousEnabled()).toBe(true);
  });
  it("validates body size, media type, campuses, coordinates, shared points and date inputs locally", async () => {
    expect((await POST(new Request(url, { method: "POST", body: "{}" }))).status).toBe(415);
    expect((await post({ ...plan, extra: "x".repeat(2200) })).status).toBe(413);
    for (const invalid of [
      { ...plan, collegeId: "UNKNOWN" },
      { ...plan, origin: { kind: "address", point: { lat: 0, lon: 0 } } },
      { ...plan, origin: { kind: "campus", collegeId: "MED01" }, collegeId: "CTY01" },
      { ...plan, timing: { kind: "arrive", localTime: "bad", bufferMinutes: 0 } },
      { ...plan, wheelchair: "yes" },
      { action: "addresses", consent: true, address: "abc" },
    ]) expect((await post(invalid)).status).toBe(400);
    expect(liveFetch).not.toHaveBeenCalled();
  });
  it("does one bounded NYC geocode and returns candidates without starting a route", async () => {
    liveFetch.mockResolvedValue(Response.json({ features: [{ geometry: { coordinates: [-73.977218, 40.752732] },
      properties: { label: "89 EAST 42 STREET, New York, NY, USA" } }] }));
    const result = await post({ action: "addresses", consent: true, address: "89 East 42nd Street, Manhattan" });
    expect(await result.json()).toMatchObject({ kind: "addresses", matches: [{ lat: 40.752732, lon: -73.977218 }] });
    expect(liveFetch).toHaveBeenCalledOnce();
    const [addressUrl, options] = liveFetch.mock.calls[0];
    expect(new URL(String(addressUrl)).hostname).toBe("geosearch.planninglabs.nyc");
    expect(new URL(String(addressUrl)).searchParams.get("size")).toBe("4");
    expect(options).toMatchObject({ cache: "no-store", redirect: "error", credentials: "omit" });
    expect(result.headers.get("cache-control")).toContain("no-store");
  });
  it("sends only locations and routing choices to the production MOTIS endpoint and never relaxes wheelchair routing", async () => {
    liveFetch.mockResolvedValue(Response.json({ itineraries: [queensTrip] }));
    const result = await post({ ...plan, wheelchair: true, address: "must never be forwarded" });
    const parsed = await result.json();
    expect(parsed).toMatchObject({ kind: "plan", wheelchair: true, collegeId: "QNS01", emptyReason: null,
      itineraries: [{ minutes: 89, walkingMeters: null, knownWalkingMeters: 757 }] });
    expect(liveFetch).toHaveBeenCalledOnce();
    const [target, init] = liveFetch.mock.calls[0];
    const u = new URL(String(target));
    expect(u.origin + u.pathname).toBe("https://api.transitous.org/api/v6/plan");
    expect(u.searchParams.get("fromPlace")).toBe("40.717367,-74.012178");
    expect(u.searchParams.get("pedestrianProfile")).toBe("WHEELCHAIR");
    expect(u.searchParams.get("useRoutedTransfers")).toBe("true");
    expect(u.searchParams.get("detailedTransfers")).toBe("true");
    expect(u.searchParams.has("time")).toBe(true);
    expect(String(target)).not.toContain("forwarded");
    expect(new Headers(init?.headers).get("User-Agent")).toMatch(/DegreePathCopilot\/[\d.]+ \(https:\/\//);
    expect(init?.signal).toBeInstanceOf(AbortSignal);
    expect(result.headers.get("cache-control")).toContain("no-store");
  });
  it("excludes all three cancelled walking connections and never requests basic transfers", async () => {
    const rejected = [
      { ...parkchester, cancelled: true },
      { ...parkchester, from: { ...parkchester.from, cancelled: true } },
      { ...parkchester, to: { ...parkchester.to, cancelled: true } },
    ].map((walk) => ({ ...queensTrip, legs: queensTrip.legs.map((leg) => leg === parkchester ? walk : leg) }));
    liveFetch.mockResolvedValueOnce(Response.json({ itineraries: rejected }));
    const result = await post({ ...plan, origin: { kind: "campus", collegeId: "QNS01" }, collegeId: "HTR01",
      wheelchair: true, timing: { kind: "arrive", localTime: "2026-12-05T05:00", bufferMinutes: 10 } });
    expect(result.status).toBe(200);
    expect(await result.json()).toMatchObject({ requestedTime: "2026-12-05T09:50:00.000Z", arriveBy: true,
      wheelchair: true, emptyReason: "cancelled-walk", itineraries: [] });
    expect(liveFetch).toHaveBeenCalledOnce();
    expect(new URL(String(liveFetch.mock.calls[0][0])).searchParams.get("detailedTransfers")).toBe("true");
  });
  it.each([
    { candidates: [], reason: null },
    { candidates: [{ ...queensTrip, cancelled: true }], reason: "cancelled" },
    { candidates: [{ ...queensTrip, cancelled: true }, { ...queensTrip, legs: [] }], reason: null },
  ])("distinguishes reported cancellations from empty or unusable results", async ({ candidates, reason }) => {
    liveFetch.mockResolvedValueOnce(Response.json({ itineraries: candidates }));
    const res = await post(plan);
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ emptyReason: reason, itineraries: [] });
    expect(liveFetch).toHaveBeenCalledOnce();
  });
  it("keeps the usable detailed trip when another candidate has a cancelled connection", async () => {
    const daytime = { startTime: "2026-12-05T15:08:00Z", endTime: "2026-12-05T16:08:00Z", transfers: 1,
      legs: [{ mode: "WALK", distance: 568 }, { mode: "BUS", displayName: "QM4" }, { mode: "WALK", distance: 131 },
        { mode: "BUS", displayName: "M2" }, { mode: "WALK", distance: 311 }] };
    liveFetch.mockResolvedValueOnce(Response.json({ itineraries: [{ ...queensTrip, cancelled: true }, daytime] }));
    const data = await (await post(plan)).json();
    expect(data).toMatchObject({ emptyReason: null, itineraries: [{ minutes: 60, transfers: 1, walkingMeters: 1010 }] });
    expect(liveFetch).toHaveBeenCalledOnce();
  });
  it("does not retry a provider error or a malformed result", async () => {
    liveFetch.mockResolvedValueOnce(new Response(null, { status: 429 }));
    expect((await post(plan)).status).toBe(429);
    liveFetch.mockResolvedValueOnce(Response.json({}));
    expect((await post(plan)).status).toBe(502);
    expect(liveFetch).toHaveBeenCalledTimes(2);
  });
  it("bounds streamed and declared response sizes without echoing upstream content", async () => {
    liveFetch.mockResolvedValueOnce(Response.json({ features: [], notes: "x".repeat(70_000) }));
    expect((await post({ consent: true, action: "addresses", address: "89 East 42nd Street" })).status).toBe(502);
    liveFetch.mockResolvedValueOnce(new Response("private provider error", { headers: {
      "Content-Type": "application/json", "Content-Length": "9000000",
    } }));
    const failed = await post(plan);
    expect(failed.status).toBe(502);
    expect(await failed.text()).not.toContain("private provider");
    liveFetch.mockResolvedValueOnce(new Response(null, { status: 429 }));
    expect((await post(plan)).status).toBe(429);
    liveFetch.mockRejectedValueOnce(new DOMException("provider request", "TimeoutError"));
    expect((await post(plan)).status).toBe(502);
  });
});
