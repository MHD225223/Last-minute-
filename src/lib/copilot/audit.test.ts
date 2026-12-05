import { describe, expect, it } from "vitest";
import { lineEvidence, readLines, verifyAudit } from "./audit";

describe("selected audit excerpts", () => {
  it("accepts up to eighty selected lines, rejects mixed or raw documents", () => {
    expect(readLines({ lines: Array(80).fill("TEST 104 | needed") })).toHaveLength(80);
    for (const lines of [[], Array(81).fill("TEST 104"), ["TEST 104\nTEST 200"], ["%PDF-1.4"], ["x".repeat(241)],
      ["TEST 104 student ID: 12345678"], ["name: given name TEST 104"]]) expect(readLines({ lines })).toBeNull();
  });
  it.each([
    ["TEST 101 | completed | 3 credits", "completed", 3],
    ["TEST-205 | still needed | credits: 2.5", "needed", 2.5],
    ["TEST 101A | transferred | 4 cr", "transfer", 4],
    ["TEST 101 | in-progress", "in-progress", null],
    ["TEST 101 | not applicable | 0 units", "nonapplicable", 0],
    ["TEST 101 | not yet completed", "unresolved", null],
    ["TEST 101 | transfer pending", "unresolved", null],
    ["TEST 101 | unresolved | completed", "unresolved", null],
    ["TEST 101–205 | completed", "unresolved", null],
    ["TEST 101 | prerequisite completed", "unresolved", null],
    ["TEST 101 | completed | grade F", "unresolved", null],
    ["TEST 101 or TEST 201 | needed", "unresolved", null],
    ["TEST 101 | completed or in progress", "unresolved", null],
    ["TEST 101 | completed | 2 credits or 3 credits", "unresolved", null],
    ["TEST 101 | completed | 3–4 credits", "unresolved", null],
    ["TEST 101 | grade B | Fall 2031", "unresolved", null],
    ["Requirement heading", "unresolved", null],
  ])("only extracts explicit line evidence from %s", (text, status, credits) => {
    expect(lineEvidence(String(text), 0)).toMatchObject({ line: 0, status, credits });
  });
  it("requires the status, course, credit value and original index to agree", () => {
    const anchors = ["Another line", "TEST 101 | completed | 3 credits", "TEST 201 | needed", "TEST 301 | in progress | 4 credits"].map(lineEvidence);
    const result = verifyAudit(anchors, { items: [
      { line: 1, code: "TEST101", status: "completed", credits: 3 },
      { line: 2, code: "TEST 101", status: "completed", credits: 3 },
      { line: 3, code: "TEST 301", status: "in-progress", credits: 9 },
      { line: 4, code: "TEST 401", status: "completed", credits: 2 },
    ] });
    expect(result).toEqual([
      { line: 0, code: "", status: "unresolved", credits: null },
      { line: 1, code: "TEST 101", status: "completed", credits: 3 },
      { line: 2, code: "TEST 201", status: "unresolved", credits: null },
      { line: 3, code: "TEST 301", status: "unresolved", credits: null },
    ]);
    expect(verifyAudit(anchors, { items: [anchors[1], anchors[1]] })[1].status).toBe("unresolved");
    expect(verifyAudit(anchors, { items: [{ ...anchors[1], status: "transfer" }] })[1].status).toBe("unresolved");
  });
});
