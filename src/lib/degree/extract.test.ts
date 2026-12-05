import { describe, expect, it } from "vitest";
import { extractPage, redactedCourseLine } from "./extract";
import { toDraft } from "./record";

describe("local academic extraction", () => {
  it("uses explicit status, page, credits and literal course prerequisites", () => {
    const [row] = extractPage(["Still needed: CSCI 220, 3.50 credits. Prerequisites: CSCI 120 and MATH 101."], 4);
    expect(row).toMatchObject({ code: "CSCI 220", status: "needed", credits: 3.5, prerequisites: ["CSCI 120", "MATH 101"], source: { page: 4, kind: "pdf" } });
    expect(row.source.snippet).toContain("3.50 credits");
    expect(row.source.snippet).toContain("Still needed");
  });
  it("recognizes section labels, preserves non-applied and transfer evidence, and resets at a new heading", () => {
    const rows = extractPage(["Accepted transfer credits", "Course Title Grade Credits Term", "ENG 101 3 credits", "In progress",
      "ART 110 2 credits", "Nonapplicable", "ART 100 credits: 0", "Other information", "PHYS 100"], 1);
    expect(rows.map(({ status, credits }) => [status, credits])).toEqual([["transfer", 3], ["in-progress", 2], ["nonapplicable", 0], ["unresolved", null]]);
  });
  it("keeps fallthrough and ambiguous electives unresolved even with a passing grade or completion cue", () => {
    const rows = extractPage(["Fallthrough Courses (3 Credits)", "ART 101 Drawing A 3.00 Spring 2025",
      "HIST 110 Completed 3 credits", "Elective courses not allowed", "MUS 100 Music A 2.00 Fall 2025"], 3);
    expect(rows.map((r) => r.status)).toEqual(["unresolved", "unresolved", "unresolved"]);
    expect(rows[0].credits).toBe(3);
    expect(rows[0].source.snippet).toContain("Fallthrough");
    expect(extractPage(["BIO 100 Biology A 4.00 Fall 2024"], 2)[0].status).toBe("unresolved");
  });
  it("does not turn a choice or an unnamed credit requirement into multiple needed courses", () => {
    const rows = extractPage(["Still needed: 1 Class in ENG 201 or ENG 202", "Still needed: 6 credits in liberal arts",
      "Still needed: CSCI 2@"], 5);
    expect(rows).toHaveLength(3);
    for (const row of rows) expect(row).toMatchObject({ status: "unresolved", code: "", credits: null, source: { page: 5 } });
    expect(rows[0].source.snippet).toContain("ENG 201 or ENG 202");
  });
  it("keeps missing credits and complex prerequisite rules unknown", () => {
    const [row] = extractPage(["Needed: MATH 210 Fall 2027 Prereq: MATH 110 or instructor permission"], 1);
    expect(row).toMatchObject({ code: "MATH 210", credits: null, prerequisites: null });
    expect(extractPage(["Needed: MATH 210, 3 credits. Prereq: None"], 1)[0].prerequisites).toEqual([]);
  });
  it("does not promote negations, uncertain transfers, or contradictory signals", () => {
    expect(extractPage(["ENG 101 not completed", "BIO 110 may transfer", "ART 210 transfer pending", "MAT 100 completed and needed"], 1)
      .map((r) => r.status)).toEqual(["needed", "unresolved", "unresolved", "unresolved"]);
  });
  it("does not mistake short course numbers, credit ranges or conflicting amounts for a credit award", () => {
    const rows = extractPage(["CS 10 credits: 3", "MAT 150 needed 3 to 4 credits", "ART 110 2 credits, credits: 3", "BIO 120 -1 credits"], 1);
    expect(rows.map((r) => [r.code, r.credits])).toEqual([["CS 10", 3], ["MAT 150", null], ["ART 110", null], ["BIO 120", null]]);
    expect(redactedCourseLine(rows[1])).toBeNull();
  });
  it("never substitutes a prerequisite or one unconfirmed alternative for a PDF course in an AI line", () => {
    const [first, choice] = extractPage(["Needed: ENG 201, 3 credits. Prereq: ENG 101", "Still needed: ENG 202 or ENG 203"], 2);
    expect(redactedCourseLine({ ...first, code: "ENG 101" })).toBeNull();
    expect(redactedCourseLine({ ...choice, code: "ENG 202" })).toBeNull();
  });
  it("discards identity lines, free text and metadata, and restricts model lines to academic tokens", () => {
    const rows = extractPage(["Student ID: 12345678", "Student Name: PRIVATE NAME", "private@example.org",
      "Fall 2025", "Page 3", "MAT 110 PRIVATE NAME Transfer credits: 3"], 2);
    expect(rows).toHaveLength(1);
    expect(JSON.stringify(rows)).not.toMatch(/PRIVATE|12345678|@/);
    const row = toDraft(rows[0]);
    row.source = { ...row.source, snippet: row.source.snippet + " PRIVATE NAME private@example.org" };
    expect(redactedCourseLine(row)).toBe("MAT 110 | Transfer credits | credits: 3");
    expect(redactedCourseLine({ ...row, code: "CS 110" })).toBeNull();
    expect(redactedCourseLine(toDraft())).toBeNull();
  });
});
