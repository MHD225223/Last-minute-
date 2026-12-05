import { describe, expect, it } from "vitest";
import { readSavedSections } from "../cuny/saved";
import { mobilityHref, readInput, readPreferences, replaceFields } from "./location";
import { addSelection, blocksKey, readBlocks } from "./plan";

const ref = { collegeId: "BAR01", termId: "1272", subjectId: "CMIS", classNumber: "12345",
  evidence: { receivingId: "045511/1", homeCode: "CSC 10000", homeCollege: "City College" } };

describe("finder browser contracts", () => {
  it("saves public class identifiers and receiving-course evidence through the shared semester decoder", () => {
    const saved = addSelection(null, ref);
    expect(readSavedSections(JSON.stringify(saved))).toEqual([ref]);
    expect(addSelection(JSON.stringify(saved), { ...ref, subjectId: "CIS" })).toEqual([ref]);
  });
  it("checks the shared 12-section limit without overwriting existing or malformed storage", () => {
    const list = Array.from({ length: 12 }, (_, i) => ({ ...ref, classNumber: String(i + 1) }));
    expect(() => addSelection(JSON.stringify(list), ref)).toThrow(/12/);
    expect(() => addSelection("broken", ref)).toThrow();
  });
  it("validates persistent weekly work blocks and scopes them to the selected term", () => {
    const block = { weekday: 1, start: "09:00", end: "17:00" };
    expect(readBlocks(JSON.stringify([block]))).toEqual([block]);
    expect(blocksKey("1272")).not.toBe(blocksKey("1269"));
    for (const bad of [{ ...block, weekday: 7 }, { ...block, start: "25:00" }, { ...block, end: "08:00" }])
      expect(() => readBlocks(JSON.stringify([bad]))).toThrow();
  });
  it("reads legacy work hours alongside named and unnamed class times and retains only schedule fields", () => {
    const time = { weekday: 2, start: "10:00", end: "11:30" };
    const named = { ...time, kind: "class", courseCode: "csc211" };
    const unnamed = { ...time, kind: "class" };
    const stored = JSON.stringify([time, { ...named, note: "unexpected field" }, unnamed]);
    expect(readBlocks(stored)).toEqual([time, { ...named, courseCode: "CSC 211" }, unnamed]);
    for (const invalid of [
      { ...named, courseCode: "Meet my study group after class" },
      { ...named, courseCode: "EMPLID 12345" },
      { ...named, kind: "work" },
      { ...time, kind: "note" },
    ]) expect(() => readBlocks(JSON.stringify([invalid]))).toThrow();
  });
  it("preserves core, disambiguation and sort parameters across preference updates and undo", () => {
    const original = new URLSearchParams("q=CSC211&college=BMC01&term=1272&subject=CSC&course=12345%2F1&priority=walking");
    const changed = replaceFields(original, { evening: "1", stepFree: "1", format: "hybrid" });
    expect(readInput(changed)).toEqual(readInput(original));
    expect(readPreferences(changed)).toEqual({ evening: true, stepFree: true, format: "hybrid", priority: "walking" });
    expect(replaceFields(changed, { evening: "", stepFree: "", format: "" }).toString()).toBe(original.toString());
  });
  it("links to the host with an independently encoded return URL for the exact finder selection", () => {
    const query = new URLSearchParams({ college: "CTY01", term: "1272", q: "CSC 10000", subject: "CSC",
      course: "045511/1", format: "hybrid", evening: "1", stepFree: "1", priority: "walking" }).toString();
    const link = new URL(mobilityHref("BAR01", query), "http://localhost");
    expect(link.pathname).toBe("/mobility");
    expect([...link.searchParams.keys()]).toEqual(["college", "back"]);
    expect(link.searchParams.get("college")).toBe("BAR01");
    expect(link.searchParams.get("back")).toBe("/finder?" + query);
    expect(new URL(mobilityHref("BAR01", ""), link).searchParams.get("back")).toBe("/finder");
  });
});
