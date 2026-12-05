import { describe, expect, it } from "vitest";
import { completeOrder, firstChoices, readOrderRequest } from "./plan-order";

const courses = [
  { code: "ENG 101", credits: 2, prerequisites: [] },
  { code: "CSC 212", credits: 4, prerequisites: ["CSC 211"] },
  { code: "CSC 211", credits: 4, prerequisites: ["MAT 101"] },
  { code: "BIO 101", credits: 5, prerequisites: null },
];
const input = { courses, load: 6, priority: "prerequisites" as const };

describe("reviewed AI planning order", () => {
  it("prioritizes a reviewed prerequisite chain, a lighter start, or a requested course", () => {
    expect(firstChoices(input)).toEqual(["CSC 211"]);
    expect(firstChoices({ ...input, priority: "lighter" })).toEqual(["ENG 101"]);
    expect(firstChoices({ ...input, priority: "course", course: "CSC 212" })).toEqual(["CSC 211"]);
    expect(firstChoices({ ...input, load: 1 })).toEqual([]);
  });
  it("rejects duplicates, private extra fields, invalid codes and a focus outside the list", () => {
    expect(readOrderRequest(input)).toEqual(input);
    expect(readOrderRequest({ ...input, courses: [...courses, courses[0]] })).toBeNull();
    expect(readOrderRequest({ ...input, studentName: "Example" })).toBeNull();
    expect(readOrderRequest({ ...input, courses: [{ ...courses[0], source: "private" }] })).toBeNull();
    expect(readOrderRequest({ ...input, courses: [{ ...courses[0], code: "EMPLID 1234" }] })).toBeNull();
    expect(readOrderRequest({ ...input, priority: "course", course: "CSC 999" })).toBeNull();
  });
  it("keeps every reviewed course once and rejects invented model output", () => {
    const starts = firstChoices(input);
    expect(completeOrder({ first: "CSC 211", next: ["CSC 212", "CSC 212"] }, courses, starts))
      .toEqual(["CSC 211", "CSC 212", "ENG 101", "BIO 101"]);
    expect(completeOrder({ first: "CSC 212", next: [] }, courses, starts)).toBeNull();
    expect(completeOrder({ first: "CSC 211", next: ["CSC 999"] }, courses, starts)).toBeNull();
  });
});
