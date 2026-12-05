import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { chooseMobilitySummary, clearMobilitySummary, getMobilitySummary, MOBILITY_CHANGE_EVENT, SUMMARY_TTL_MS } from "./summary";

const checkedAt = "2026-12-05T07:12:00.000Z";
const estimate = { minutes: 12, walkingMeters: 465, transfers: 0, checkedAt };
const memory = new Map<string, string>();
const browser = new EventTarget();
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(checkedAt));
  memory.clear();
  vi.stubGlobal("window", Object.assign(browser, { sessionStorage: {
    getItem: (key: string) => memory.get(key) ?? null,
    setItem: (key: string, value: string) => memory.set(key, value),
    removeItem: (key: string) => memory.delete(key),
  } }));
});
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

describe("the Finder commute contract", () => {
  it("stores just four metrics after an explicit choice and notifies the same tab", () => {
    const changed = vi.fn();
    browser.addEventListener(MOBILITY_CHANGE_EVENT, changed, { once: true });
    const trip = { ...estimate, address: "private address", legs: ["private stop"], depart: checkedAt };
    expect(getMobilitySummary("BAR01")).toBeNull();
    expect(chooseMobilitySummary("BAR01", trip)).toBe(true);
    expect(getMobilitySummary("bar01")).toEqual(estimate);
    expect(JSON.parse([...memory.values()][0])).toEqual(estimate);
    expect(changed).toHaveBeenCalledOnce();
    expect(getMobilitySummary("CTY01")).toBeNull();
  });
  it("replaces only that college's choice and preserves null metrics", () => {
    chooseMobilitySummary("BAR01", estimate);
    chooseMobilitySummary("QNS01", estimate);
    chooseMobilitySummary("BAR01", { ...estimate, walkingMeters: null, transfers: null });
    expect(getMobilitySummary("BAR01")?.walkingMeters).toBeNull();
    clearMobilitySummary("BAR01");
    expect(getMobilitySummary("BAR01")).toBeNull();
    expect(getMobilitySummary("QNS01")).toEqual(estimate);
  });
  it("saves only the complete walking metric for Finder when the planner has a subtotal", () => {
    const partial = { minutes: 65, walkingMeters: null, knownWalkingMeters: 1012, transfers: 2, checkedAt };
    expect(chooseMobilitySummary("HTR01", partial)).toBe(true);
    expect(getMobilitySummary("HTR01")).toEqual({ minutes: 65, walkingMeters: null, transfers: 2, checkedAt });
    expect(JSON.parse([...memory.values()][0])).not.toHaveProperty("knownWalkingMeters");
  });
  it("expires from the provider check even when saved later", () => {
    vi.advanceTimersByTime(SUMMARY_TTL_MS - 1);
    expect(chooseMobilitySummary("BAR01", estimate)).toBe(true);
    vi.advanceTimersByTime(1);
    expect(getMobilitySummary("BAR01")).toBeNull();
    expect(memory.size).toBe(0);
    expect(chooseMobilitySummary("BAR01", estimate)).toBe(false);
  });
  it("handles server rendering, blocked storage and corrupted or future estimates", () => {
    chooseMobilitySummary("BAR01", estimate);
    const [key] = memory.keys();
    memory.set(key, "{bad");
    expect(getMobilitySummary("BAR01")).toBeNull();
    expect(chooseMobilitySummary("BAR01", { ...estimate, minutes: -1 })).toBe(false);
    expect(chooseMobilitySummary("BAR01", { ...estimate, checkedAt: "2086-01-01T00:00:00Z" })).toBe(false);
    vi.stubGlobal("window", { get sessionStorage() { throw new Error("Storage blocked"); } });
    expect(getMobilitySummary("BAR01")).toBeNull();
    expect(chooseMobilitySummary("BAR01", estimate)).toBe(false);
    vi.stubGlobal("window", undefined);
    expect(getMobilitySummary("BAR01")).toBeNull();
  });
});
