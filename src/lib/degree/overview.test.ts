import { afterEach, describe, expect, it, vi } from "vitest";
import { emptyProfile, reviewRecord, toDraft } from "./record";

function browser() {
  const values = new Map<string, string>();
  const sessionStorage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
    removeItem: (key: string) => { values.delete(key); },
  };
  const tab = Object.assign(new EventTarget(), { sessionStorage });
  vi.stubGlobal("window", tab);
  return { tab, values, sessionStorage };
}
function record(count = 1) {
  const rows = Array.from({ length: count }, (_, i) => ({
    ...toDraft(), code: "ART " + (100 + i), credits: 3, status: "needed" as const,
    source: { kind: "pdf" as const, page: 2, snippet: "Reviewed source excerpt" },
  }));
  return reviewRecord({ ...emptyProfile, major: "Art", college: "City College", collegeId: "CTY01", term: "Spring 2027", termId: "1272", load: 3 }, rows);
}
afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); });

describe("reviewed session and safe context", () => {
  it("restores reviewed fields and known college on refresh and republishes only the requested overview fields", async () => {
    const { tab, values } = browser();
    const { setReviewedRecord, getDegreeOverview, publishReviewedContext } = await import("./overview");
    const listener = vi.fn<(e: Event) => void>();
    tab.addEventListener("degreepath:record", listener);
    expect(getDegreeOverview()).toBeNull();
    expect(setReviewedRecord(record(8))).toBe(true);
    expect(getDegreeOverview()).toEqual({ major: "Art", remainingCredits: 24, terms: 8, neededCourses: Array.from({ length: 8 }, (_, i) => "ART " + (100 + i)), flaggedCredits: 0, collegeId: "CTY01" });
    publishReviewedContext();
    expect(listener).toHaveBeenCalledTimes(2);
    const detail = (listener.mock.lastCall![0] as CustomEvent).detail;
    expect(Object.keys(detail).sort()).toEqual(["flaggedCredits", "major", "neededCourses", "remainingCredits", "semesterPlan", "terms"]);
    expect(detail.semesterPlan).toHaveLength(6);
    expect(detail.semesterPlan[1]).toEqual({ label: "Fall 2027", courses: ["ART 101"], credits: 3 });
    expect(JSON.stringify(detail)).not.toMatch(/source|snippet|excerpt|CTY01|1272/);
    expect(values.size).toBe(1);
    expect([...values.values()][0]).not.toMatch(/prerequisiteText|"key":|fileName|rawText/);
    vi.resetModules();
    const restored = await import("./overview");
    expect(restored.readReviewedRecord()).toEqual(record(8));
  });
  it("publishes an empty context and erases tab storage on edit or clear", async () => {
    const { tab, values } = browser();
    const { setReviewedRecord, getDegreeOverview, publishReviewedContext } = await import("./overview");
    setReviewedRecord(record());
    const listener = vi.fn<(e: Event) => void>();
    tab.addEventListener("degreepath:record", listener);
    setReviewedRecord(null);
    expect(values.size).toBe(0);
    expect(getDegreeOverview()).toBeNull();
    publishReviewedContext();
    const detail = (listener.mock.lastCall![0] as CustomEvent).detail;
    expect(detail).toEqual({ major: "", remainingCredits: null, terms: 0, neededCourses: [], flaggedCredits: null, semesterPlan: [] });
  });
  it("ignores corrupt, oversized, incomplete and unreviewed data", async () => {
    const { values } = browser();
    const { setReviewedRecord, readReviewedRecord } = await import("./overview");
    setReviewedRecord(record());
    const [key] = values.keys();
    for (const value of ["{", " ".repeat(260_000), JSON.stringify({ ...record(), reviewed: false }), JSON.stringify({ ...record(), courses: [{ code: "ART 101" }] })]) {
      values.set(key, value);
      expect(readReviewedRecord()).toBeNull();
    }
  });
  it("supports reviewed planning in memory when session storage is blocked", async () => {
    const { sessionStorage, values } = browser();
    vi.spyOn(sessionStorage, "setItem").mockImplementation(() => { throw new Error("blocked"); });
    const { setReviewedRecord, getDegreeOverview } = await import("./overview");
    expect(setReviewedRecord(record())).toBe(false);
    expect(getDegreeOverview()?.major).toBe("Art");
    expect(values.size).toBe(0);
    setReviewedRecord(null);
    expect(getDegreeOverview()).toBeNull();
  });
  it("returns null during server rendering", async () => {
    const { getDegreeOverview } = await import("./overview");
    expect(getDegreeOverview()).toBeNull();
  });
});
