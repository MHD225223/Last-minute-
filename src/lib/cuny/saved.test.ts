import { describe, expect, it } from "vitest";
import { readSavedSections } from "./saved";
describe("saved real-class identifiers", () => {
  it("accepts only compact validated identifiers", () => {
    expect(
      readSavedSections(
        '[{"collegeId":"CTY01","termId":"1272","subjectId":"CMSC","classNumber":"30660"}]',
      ),
    ).toEqual([
      {
        collegeId: "CTY01",
        termId: "1272",
        subjectId: "CMSC",
        classNumber: "30660",
      },
    ]);
    expect(readSavedSections(null)).toEqual([]);
  });
  it("rejects injected URLs, wrong types, and duplicate classes", () => {
    expect(() =>
      readSavedSections(
        '[{"collegeId":"https://other.example","termId":"1272","subjectId":"CMSC","classNumber":"30660"}]',
      ),
    ).toThrow();
    expect(() =>
      readSavedSections(
        '[{"collegeId":123,"termId":"1272","subjectId":"CMSC","classNumber":"30660"}]',
      ),
    ).toThrow();
    const item = {
      collegeId: "CTY01",
      termId: "1272",
      subjectId: "CMSC",
      classNumber: "30660",
    };
    expect(() => readSavedSections(JSON.stringify([item, item]))).toThrow();
  });
});
