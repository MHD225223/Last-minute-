import { describe, expect, it } from "vitest";
import { demoProvider } from "./provider";

describe("demo course provider", () => {
  it("searches a home college by code and title without title-based equivalencies", () => {
    expect(
      demoProvider.searchCourses("col-home", "algebra").map((c) => c.id),
    ).toEqual(["c-home-math101"]);
    expect(demoProvider.searchCourses("col-home", "math 101")).toHaveLength(1);
    expect(demoProvider.searchCourses("missing", "")).toEqual([]);
  });
  it("keeps unmapped courses and unavailable terms out of section results", () => {
    const results = demoProvider.findEquivalents(
      "c-home-math101",
      "2027-spring",
    );
    expect(results.some((r) => r.hostCourse.id === "c-b-math105")).toBe(false);
    expect(
      demoProvider.findEquivalents("c-home-math101", "not-a-term"),
    ).toEqual([]);
  });
  it("resolves linked labs and flags unknown meetings or seats", () => {
    const detail = demoProvider.getSection("s-a110-evening");
    expect(detail?.linkedSections.map((s) => s.id)).toEqual(["s-a110-lab"]);
    expect(demoProvider.getSection("s-a110-tba")?.uncertainties).toContain(
      "Meeting times need confirmation",
    );
    expect(demoProvider.getSection("s-a110-tba")?.uncertainties).toContain(
      "Seat availability is unknown",
    );
    expect(demoProvider.getSection("missing")).toBeUndefined();
  });
});
