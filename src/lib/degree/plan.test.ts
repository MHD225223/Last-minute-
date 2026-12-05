import { describe, expect, it } from "vitest";
import { degreeTermLabel, planDegree } from "./plan";
import { emptyProfile, finderHref, normalizeCode, reviewRecord, toDraft, type DegreeCourse, type DegreeStatus } from "./record";

function course(code: string, status: DegreeStatus, credits: number | null, prerequisites: string[] | null = []): DegreeCourse {
  return { code, status, credits, prerequisites, source: { kind: "manual", page: null, snippet: "" } };
}
function plan(courses: DegreeCourse[], load: number | null = null) {
  return planDegree(reviewRecord({ ...emptyProfile, load }, courses.map(toDraft)));
}

describe("term proposals from reviewed evidence", () => {
  it("respects prerequisite barriers, accepted transfer, fractional credit loads, and in-progress conditions downstream", () => {
    const result = plan([
      course("BIO 301", "needed", 2, ["BIO 201"]),
      course("BIO 201", "needed", 2.5, ["BIO 100", "CHEM 100"]),
      course("BIO 100", "in-progress", 4),
      course("CHEM 100", "transfer", 3),
      course("ART 111", "needed", 0.5),
      course("ENG 101", "completed", 3),
      course("ART 120", "needed", 1, ["ENG 101"]),
    ], 3);
    expect(result.terms.map((t) => [t.credits, t.courses.map((r) => r.course.code)])).toEqual([
      [3, ["BIO 201", "ART 111"]], [3, ["BIO 301", "ART 120"]],
    ]);
    expect(result.terms[1].courses[0].conditions.join(" ")).toContain("Pass BIO 100");
    expect(result.overview.remainingCredits).toBe(6);
  });
  it("keeps unspecified rules conditional and excludes courses with missing prerequisites, unknown credits, or excess load", () => {
    const result = plan([course("ART 110", "needed", 0, null), course("ART 120", "needed", 2, ["ART 110"]),
      course("BIO 200", "needed", 3, ["BIO 100"]), course("BIO 310", "needed", 3, ["BIO 200"]),
      course("ENG 100", "needed", null), course("CHEM 201", "needed", 4)], 3);
    expect(result.terms.map((t) => t.credits)).toEqual([0, 2]);
    expect(result.terms[1].courses[0].conditions).toEqual(["Check the prerequisites for ART 110."]);
    expect(result.held.map((item) => item.reasons.join(" "))).toEqual([
      expect.stringContaining("missing prerequisite BIO 100"), expect.stringContaining("Resolve BIO 200"),
      expect.stringContaining("credit value"), expect.stringContaining("term load"),
    ]);
    expect(result.overview.remainingCredits).toBeNull();
  });
  it("distinguishes cycles from dependent holds, including a self-reference", () => {
    const result = plan([course("MAT 101", "needed", 1, ["MAT 102"]), course("MAT 102", "needed", 1, ["MAT 101"]),
      course("SCI 200", "needed", 3, ["MAT 101"]), course("ENG 100", "needed", 2, ["ENG 100"])]);
    expect(result.terms).toEqual([]);
    expect(result.held.map((i) => i.reasons.join())).toEqual([
      expect.stringContaining("cycle"), expect.stringContaining("cycle"), expect.stringContaining("Resolve MAT 101"), expect.stringContaining("cycle"),
    ]);
  });
  it("does not satisfy a prerequisite with unresolved, nonapplicable, or disputed attempts", () => {
    const result = plan([course("ART 100", "unresolved", 2), course("MAT 100", "nonapplicable", 3),
      course("BIO 100", "completed", 3), course("BIO 100", "needed", 3),
      course("SCI 200", "needed", 2, ["ART 100", "MAT 100", "BIO 100"])]);
    expect(result.overview).toMatchObject({ terms: 0, remainingCredits: null, flaggedCredits: 5, neededCourses: ["BIO 100", "SCI 200"] });
    expect(result.held.find((r) => r.course.code === "SCI 200")?.reasons).toHaveLength(3);
  });
  it("keeps unestablished totals unknown and never adds catalog courses", () => {
    expect(plan([course("ENG 101", "completed", 3)]).overview).toMatchObject({ terms: 0, neededCourses: [], remainingCredits: null, flaggedCredits: 0 });
    expect(plan([course("ART 101", "unresolved", null)]).overview.flaggedCredits).toBeNull();
    expect(plan([course("ART 101", "needed", 0)]).overview.remainingCredits).toBe(0);
  });
});

describe("term labels, review, and finder links", () => {
  it("uses spring and fall after the selected starting semester", () => {
    expect([0, 1, 2, 3].map((i) => degreeTermLabel("2027 Spring Term", i))).toEqual(["Spring 2027", "Fall 2027", "Spring 2028", "Fall 2028"]);
    expect(degreeTermLabel("Fall 2027", 1)).toBe("Spring 2028");
    expect(degreeTermLabel("Winter 2027", 1)).toBe("Spring 2027");
    expect(degreeTermLabel("Summer 2027", 1)).toBe("Fall 2027");
    expect(degreeTermLabel("Undecided", 0)).toBe("Undecided");
    expect(degreeTermLabel("", 2)).toBe("Term 3");
    expect(degreeTermLabel("Fall 2027 or Spring 2028", 2)).toBe("Term 3");
  });
  it("preserves zero, unknown and reviewed prerequisites, and rejects malformed numeric and course inputs", () => {
    expect(normalizeCode("math-201.50w")).toBe("MATH 201.50W");
    expect(normalizeCode("Fall 2026")).toBeNull();
    const row = toDraft(course("eng101", "needed", 0, null));
    expect(reviewRecord(emptyProfile, [row]).courses[0]).toMatchObject({ code: "ENG 101", credits: 0, prerequisites: null });
    expect(() => reviewRecord(emptyProfile, [{ ...row, prerequisiteText: "MAT 100 or MAT 110" }])).toThrow(/prerequisite|course codes/i);
    expect(() => reviewRecord(emptyProfile, [{ ...row, credits: -1 }])).toThrow(/credits/);
    expect(() => reviewRecord(emptyProfile, [{ ...row, code: "Student ID 12345678" }])).toThrow();
    expect(() => reviewRecord({ ...emptyProfile, load: 0 }, [row])).toThrow(/load/);
    expect(() => reviewRecord(emptyProfile, [])).toThrow();
  });
  it("keeps a sourced unnamed requirement unresolved", () => {
    const row = toDraft();
    row.source = { kind: "manual", page: 4, snippet: "Writing-intensive requirement" };
    expect(reviewRecord(emptyProfile, [row]).courses[0]).toMatchObject({ code: "", status: "unresolved", source: row.source });
    expect(() => reviewRecord(emptyProfile, [{ ...row, status: "needed" }])).toThrow();
  });
  it("provides only known finder filters", () => {
    const profile = { ...emptyProfile, collegeId: "CTY01", termId: "1272" };
    expect(finderHref("CSC 10000", profile)).toBe("/finder?college=CTY01&q=CSC+10000&term=1272");
    expect(finderHref("CSC 10000", { ...profile, collegeId: "" })).toBe("/finder?q=CSC+10000");
    expect(finderHref("CSC 10000", { ...profile, termId: "" })).toBe("/finder?college=CTY01&q=CSC+10000");
  });
});
