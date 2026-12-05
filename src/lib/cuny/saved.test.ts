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
  it("retains an official receiving-course identifier and discards malformed optional evidence", () => {
    const item = { collegeId: "HTR01", termId: "1272", subjectId: "CMSC", classNumber: "3304" };
    const evidence = { receivingId: "045511/1", homeCode: "CSC 10000", homeCollege: "City College" };
    expect(readSavedSections(JSON.stringify([{ ...item, evidence }]))[0].evidence).toEqual(evidence);
    expect(readSavedSections(JSON.stringify([{ ...item, evidence: { ...evidence, receivingId: "//another.example" } }]))).toEqual([item]);
  });
});
