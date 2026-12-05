import { describe, expect, it } from "vitest";
import type { Meeting } from "../data/types";
import { readPreferences } from "./location";
import { readBlocks, weeklyConflict, type WorkBlock } from "./plan";
import { deliveryFormat, finderContext, rankSections, type Constraints } from "./rank";
import { CLASS_SOURCE, type FinderRow } from "./types";

const monday: Meeting = { weekday: 1, start: "17:00", end: "18:15", kind: "lecture", startDate: "2027-02-01", endDate: "2027-05-01" };
const host = { collegeId: "BAR01", collegeName: "Baruch College", courseCodes: ["CIS 2300"], subjectIds: ["CMIS"], details: ["Credits: 3"] };
const home = [{ ...host, collegeId: "CTY01", collegeName: "City College", courseCodes: ["CSC 10000"] }];
const base: FinderRow = {
  section: {
    id: "BAR01-1272-12345", collegeId: "BAR01", collegeName: "Baruch College", termId: "1272", termName: "Spring",
    classNumber: "12345", courseCode: "CIS 2300", title: "Programming", sectionCode: "A",
    meetingText: ["Mo 5:00PM - 6:15PM"], dateText: ["02/01/2027 - 05/01/2027"], rooms: [], instructors: [],
    meetings: [monday], delivery: "In Person", seatStatus: "open", checkedAt: "2026-12-05T12:00:00Z",
    sourceUrl: CLASS_SOURCE, uncertainties: [],
  },
  subject: "CMIS", route: null, mappings: [{ id: "0", host, home, listed: true }],
};
const prefs = readPreferences(new URLSearchParams());
const schedule: Constraints = { saved: [], unresolvedPlan: false, blocks: [] };
const section = (details: Partial<FinderRow["section"]>): FinderRow => ({ ...base, section: { ...base.section, ...details } });

describe("finder preference and schedule checks", () => {
  it("excludes a conflict in any required meeting, including weekly blocks and saved sections, before ranking", () => {
    const second = { ...monday, weekday: 4, start: "12:00", end: "13:00" };
    const row = section({ meetings: [monday, second] });
    const saved = { ...base.section, id: "other-section", meetings: [second] };
    expect(rankSections([row], prefs, { ...schedule, saved: [saved] }).excluded.get("Overlaps a saved section")).toBe(1);
    expect(rankSections([row], prefs, { ...schedule, blocks: [{ weekday: 4, start: "12:30", end: "13:30" }] })
      .excluded.get("Overlaps a work block")).toBe(1);
  });
  it("permits back-to-back meetings, nonoverlapping dates, another term, and the saved section itself", () => {
    const saved = [
      base.section, { ...base.section, id: "other", termId: "1269" },
      { ...base.section, id: "earlier", meetings: [{ ...monday, endDate: "2027-01-31", startDate: "2027-01-01" }] },
    ];
    expect(rankSections([base], prefs, { ...schedule, saved, blocks: [{ weekday: 1, start: "18:15", end: "20:00" }] }).matches).toHaveLength(1);
  });
  it("gives the finder and advisor the same class and work conflict reasons, including legacy work hours", () => {
    const time = { weekday: 4, start: "12:15", end: "13:15" };
    const [work] = readBlocks(JSON.stringify([time]));
    const named: WorkBlock = { ...time, kind: "class", courseCode: "CSC 211" };
    const unnamed: WorkBlock = { ...time, kind: "class" };
    const row = section({ meetings: [monday, { ...monday, weekday: 4, start: "12:00", end: "13:00" }] });
    const cases: [WorkBlock[], string][] = [
      [[work], "Overlaps a work block"],
      [[named], "Overlaps an existing class (CSC 211)"],
      [[unnamed], "Overlaps an existing class"],
      [[work, named], "Overlaps an existing class (CSC 211) and a work block"],
    ];
    for (const [blocks, reason] of cases) {
      expect(weeklyConflict(row.section, blocks)).toBe(reason);
      expect(rankSections([row], prefs, { ...schedule, blocks }).excluded.get(reason)).toBe(1);
    }
    expect(weeklyConflict(row.section, [{ ...named, start: "13:00" }])).toBeNull();
    expect(weeklyConflict(section({ meetings: [] }).section, [named])).toBeNull();
    const singleMonday = section({ meetings: [{ ...monday, weekday: 4, startDate: "2027-02-01", endDate: "2027-02-01" }] });
    expect(weeklyConflict(singleMonday.section, [{ ...named, start: "17:15", end: "17:45" }])).toBeNull();
  });
  it("honors every recorded evening meeting and keeps an unpublished schedule uncertain", () => {
    const daytime = section({ meetings: [monday, { ...monday, weekday: 3, start: "16:59" }] });
    const unknown = section({ meetings: [], meetingText: ["TBA"] });
    const result = rankSections([base, daytime, unknown], { ...prefs, evening: true }, schedule);
    expect(result.matches).toHaveLength(1);
    expect(result.excluded.get("Starts before 5 p.m.")).toBe(1);
    expect(result.uncertain[0].reasons.join(" ")).toContain("Meeting times");
  });
  it.each([
    ["Online-Asynchronous", "online"], ["Online Synchronous", "online"], ["Hybrid Asynchronous", "hybrid"],
    ["In Person", "in-person"], ["TBA", null], ["HyFlex", null], ["In Person or Online", null],
  ])("classifies %s from the published instruction mode", (name, result) => {
    expect(deliveryFormat(name!)).toBe(result);
  });
  it("excludes known format mismatches and closed seats while retaining unknown format and waitlist separately", () => {
    const online = section({ delivery: "Online Synchronous" });
    const rows = [base, online, section({ delivery: "Unknown" }), section({ delivery: "Online", seatStatus: "waitlist" }),
      section({ seatStatus: "closed" })];
    const result = rankSections(rows, { ...prefs, format: "online" }, schedule);
    expect(result.matches).toHaveLength(1);
    expect(result.uncertain).toHaveLength(2);
    expect(result.excluded.get("Closed sections")).toBe(1);
    expect(result.excluded.get("Different instruction format")).toBe(1);
  });
  it("keeps incomplete saved schedules, multi-course rules and unverified step-free trips in Needs confirmation", () => {
    const combo = { ...base, mappings: [{ ...base.mappings[0], host: { ...host, courseCodes: ["CIS 2300", "CIS 3120"] } }] };
    const multiAward = { ...base, mappings: [{ ...base.mappings[0], home: [{ ...home[0], courseCodes: ["CSC 10000", "CSC 99902"] }] }] };
    const withRoute = { ...base, route: { minutes: 1, walkingMeters: 0, transfers: 0, checkedAt: base.section.checkedAt } };
    expect(rankSections([combo, multiAward], prefs, schedule).uncertain.map((row) => row.reasons[0]))
      .toEqual([expect.stringContaining("CIS 2300 + CIS 3120"), expect.stringContaining("CSC 10000 + CSC 99902")]);
    expect(rankSections([withRoute], { ...prefs, stepFree: true }, schedule).uncertain[0].reasons[0]).toContain("every required classroom");
    expect(rankSections([base], prefs, { ...schedule, unresolvedPlan: true }).matches).toHaveLength(0);
  });
  it("ranks known values by the chosen priority, keeps zero transfers valid and leaves missing trips last", () => {
    const ranked = (id: string, minutes: number, transfers: number | null) => ({
      ...section({ id }), route: { minutes, walkingMeters: null, transfers, checkedAt: base.section.checkedAt },
    });
    const rows = [base, ranked("z", 30, 0), ranked("a", 10, 2), ranked("b", 15, null)];
    expect(rankSections(rows, prefs, schedule).matches.map((r) => r.section.id)).toEqual(["a", "b", "z", base.section.id]);
    expect(rankSections(rows, { ...prefs, priority: "transfers" }, schedule).matches.slice(0, 2).map((r) => r.section.id)).toEqual(["z", "a"]);
  });
  it("requires one independent rule to satisfy the checks when a section has alternate transfer rules", () => {
    const direct = { ...base.mappings[0], host: { ...host, details: ["Minimum grade: B"] } };
    const combo = { ...base.mappings[0], host: { ...host, courseCodes: ["CIS 2300", "CIS 3120"] } };
    const result = rankSections([{ ...base, mappings: [direct, combo] }], prefs, schedule);
    expect(result.matches).toHaveLength(0);
    expect(result.uncertain[0].reasons).toContain("Review the published requisites or conditions in the transfer rule.");
  });
  it("explains each row from its own rule, reported seat or confirmed filter and selected trip metric", () => {
    const online = section({ delivery: "Online Synchronous" });
    const checked = rankSections([online], prefs, schedule).matches[0];
    expect(checked.why).toContain("CIS 2300 for CSC 10000");
    expect(checked.why).toContain("open at the last check");
    expect(rankSections([online], { ...prefs, format: "online" }, schedule).matches[0].why).toContain("Online Synchronous");
    expect(rankSections([online], { ...prefs, evening: true }, schedule).matches[0].why).toContain("every listed meeting starts at 5 p.m.");
    const route = { minutes: 32, walkingMeters: null, transfers: 0, checkedAt: online.section.checkedAt };
    expect(rankSections([{ ...online, route }], prefs, schedule).matches[0].why).toContain("estimated 32 minutes");
    expect(rankSections([{ ...online, route }], { ...prefs, priority: "transfers" }, schedule).matches[0].why).toContain("0 transfers");
    expect(rankSections([{ ...online, route }], { ...prefs, priority: "walking" }, schedule).matches[0].why).not.toContain("walking");
    const unknown = section({ meetings: [], seatStatus: "unknown", delivery: "Unknown" });
    const question = rankSections([unknown], { ...prefs, stepFree: true, evening: true }, schedule).uncertain[0];
    expect(question.why).toBe("Transfer Explorer lists CIS 2300 for CSC 10000 credit.");
    expect(question.reasons.join(" ")).toContain("Step-free");
  });
  it("explains a combined rule without presenting a component as a standalone transfer option", () => {
    const combination = { ...base.mappings[0], host: { ...host, courseCodes: ["CIS 2300", "CIS 3120"] } };
    const row = rankSections([{ ...base, mappings: [combination] }], prefs, schedule).uncertain[0];
    expect(row.why).toContain("required combination of CIS 2300 + CIS 3120");
    expect(row.why).not.toContain("lists CIS 2300 for CSC 10000 credit");
  });
  it("caps assistant context, identifies class and provenance, preserves combinations, and clears empty results", () => {
    const combo = { ...base, reasons: ["Private schedule reason"], mappings: [{ ...base.mappings[0], host: { ...host, courseCodes: ["CIS 2300", "CIS 3120"] } }] };
    const context = finderContext("CSC 10000", Array(12).fill(combo));
    expect(context.results).toHaveLength(8);
    expect(context.results[0]).toMatchObject({ college: host.collegeName, source: CLASS_SOURCE, seats: "open" });
    expect(context.results[0].code).toContain("CIS 2300 + CIS 3120");
    expect(context.results[0].meetings).toContain("Class 12345");
    expect(context.results[0].meetings).toContain("02/01/2027");
    expect(JSON.stringify(context)).not.toContain("Private schedule reason");
    expect(finderContext("", [])).toEqual({ course: "", results: [] });
  });
});
