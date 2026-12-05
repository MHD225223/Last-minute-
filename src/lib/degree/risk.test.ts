import { describe, expect, it } from "vitest";
import { creditRisks } from "./risk";
import { emptyProfile, reviewRecord, toDraft, type DegreeCourse, type DegreeStatus } from "./record";
import { sampleRecord } from "./sample";
import { planDegree } from "./plan";

function course(code: string, status: DegreeStatus, credits: number | null, snippet = ""): DegreeCourse {
  return { code, status, credits, prerequisites: [], source: { kind: "manual", page: null, snippet } };
}
const risks = (rows: DegreeCourse[]) => creditRisks(reviewRecord(emptyProfile, rows.map(toDraft)));

describe("credits that may not count", () => {
  it("explains each flagged course with a reason and an advisor question", () => {
    const result = risks([
      course("ART 105", "unresolved", 3, "Fallthrough Courses"),
      course("MAT 206", "nonapplicable", 4, "Insufficient Grade: F (4) Fall 2025"),
      course("PSY 100", "nonapplicable", 3, "Not applicable to major"),
      course("HIS 101", "unresolved", null, "pending"),
      course("ENG 101", "completed", 3),
      course("", "unresolved", null, "Still needed … 6 credits"),
    ]);
    expect(result.items.map((i) => [i.code, i.kind])).toEqual([
      ["ART 105", "fallthrough"], ["MAT 206", "grade"], ["PSY 100", "nonapplicable"], ["HIS 101", "unclear"],
    ]);
    expect(result.items[0].question).toContain("free elective");
    expect(result.knownCredits).toBe(10);
    expect(result.unknownCredits).toBe(1);
    expect(result.openRequirements).toBe(1);
  });

  it("marks repeated attempts without a stronger cue", () => {
    const result = risks([course("BIO 110", "completed", 4), course("BIO 110", "nonapplicable", 4)]);
    expect(result.items.map((i) => i.kind)).toEqual(["repeated"]);
  });

  it("the sample record demonstrates every part of the plan", () => {
    const result = creditRisks(sampleRecord());
    expect(new Set(result.items.map((i) => i.kind))).toEqual(new Set(["fallthrough", "grade", "nonapplicable"]));
    expect(result.knownCredits).toBe(12);
    const plan = planDegree(sampleRecord());
    expect(plan.held).toEqual([]);
    expect(plan.terms.length).toBeGreaterThanOrEqual(3);
  });
});
