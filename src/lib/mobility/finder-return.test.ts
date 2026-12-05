import { describe, expect, it } from "vitest";
import { mobilityHref, readInput, readPreferences } from "../finder/location";
import { finderReturnHref } from "./finder-return";

describe("returning from a trip to Finder", () => {
  it("round-trips Finder's encoded search, course choice, filters and priority", () => {
    const original = new URLSearchParams({
      college: "CTY01", term: "1272", q: "C++ & C# design", subject: "CMSC", course: "12345/1",
      format: "in-person", evening: "1", stepFree: "1", priority: "transfers",
    });
    const href = "/finder?" + original;
    const plannerUrl = new URL(mobilityHref("BAR01", original.toString()), "http://127.0.0.1:3014");
    const restored = finderReturnHref(plannerUrl.searchParams.get("back")!);
    expect(restored).toBe(href);
    const params = new URL(restored!, plannerUrl).searchParams;
    expect(readInput(params)).toEqual(readInput(original));
    expect(readPreferences(params)).toEqual(readPreferences(original));
  });

  it("keeps only Finder fields and uses the first value, matching Finder itself", () => {
    expect(finderReturnHref("/finder?q=CSC+10000&unrelated=1&priority=walking&priority=college&edit=1&back=%2Fplan"))
      .toBe("/finder?q=CSC+10000&priority=walking&edit=1");
    expect(finderReturnHref("/finder?tracking=xyz")).toBeNull();
    expect(finderReturnHref("/finder")).toBe("/finder");
    expect(finderReturnHref("/finder?priority=commute")).toBe("/finder?priority=commute");
  });

  it.each([
    undefined, "", ["/finder?q=CSC", "/finder?q=MAT"], "https://example.org/finder?q=CSC",
    "http://127.0.0.1:3014/finder?q=CSC", "//example.org/finder?q=CSC", "/plan?q=CSC",
    "/finder/../plan?q=CSC", "/finder/?q=CSC", "/finder%3Fq%3DCSC", "%2Ffinder%3Fq%3DCSC",
    "/finder?q=CSC#other", "/finder?q=CSC%0A10000", "/finder?q=" + "x".repeat(2050),
  ])("omits an absent, ambiguous or invalid return destination (%#)", (value) => {
    expect(finderReturnHref(value)).toBeNull();
  });
});
