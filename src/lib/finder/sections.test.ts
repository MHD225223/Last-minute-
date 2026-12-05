import { describe, expect, it } from "vitest";
import type { CunySection } from "../cuny/types";
import { checkSubjects, coverage, savedSchedule, sectionRows, subjectJobs } from "./sections";
import { CLASS_SOURCE, jobKey, type MappedCourse, type Mapping, type Reports } from "./types";

const host = { collegeId: "BAR01", collegeName: "Baruch College", courseCodes: ["CIS 2300"], subjectIds: ["CMIS"], details: [] };
const home = [{ ...host, collegeId: "CTY01", collegeName: "City College", courseCodes: ["CSC 10000"], subjectIds: ["CMSC"] }];
const simple: Mapping = { id: "0-0", host, home, listed: true };
const other: Mapping = { ...simple, id: "0-1", host: { ...host, collegeId: "HUN01", collegeName: "Hunter College", courseCodes: ["CSCI 12700"], subjectIds: ["CMSC"] } };
const combined: Mapping = { ...simple, id: "1-0", host: { ...host, courseCodes: ["CIS 2300", "CIS 3120"] } };
const data: MappedCourse = {
  kind: "mapped", college: { id: "CTY01", name: "City College" }, term: { id: "1272", name: "Spring" },
  course: { id: "045511/1", code: "CSC 10000", title: "Programming" }, mappings: [simple, combined, other],
  sourceUrl: "https://explorer.cuny.edu/receiving-course/045511/1", checkedAt: "2026-12-05T12:00:00Z",
};
const job = { college: "BAR01", subject: "CMIS", term: data.term.id };
const baruchKey = jobKey(job);
const hunterKey = jobKey({ college: "HUN01", subject: "CMSC", term: data.term.id });
const base: CunySection = {
  id: "BAR01-1272-12345", courseCode: "CIS   2300", collegeId: host.collegeId, collegeName: host.collegeName,
  classNumber: "12345", termId: data.term.id, termName: data.term.name, sectionCode: "A", title: "Programming",
  checkedAt: data.checkedAt, sourceUrl: CLASS_SOURCE, seatStatus: "open", delivery: "In Person", meetings: [],
  meetingText: [], dateText: [], instructors: [], rooms: [], uncertainties: [],
};
const saved = { collegeId: base.collegeId, subjectId: job.subject, termId: data.term.id, classNumber: base.classNumber };
const reports: Reports = {
  [baruchKey]: { ok: true, sections: [base, { ...base, id: "alt", courseCode: "CIS 23000" },
    { ...base, id: "term", termId: "1269" }, { ...base, id: "other", collegeId: "BMC01" }],
    checkedAt: data.checkedAt, sourceUrl: CLASS_SOURCE },
  [hunterKey]: { ok: false },
};

describe("term-specific host source checks", () => {
  it("deduplicates shared source subjects, checks saved identifiers first and bounds the requested host batch", () => {
    const prior = { ...saved, termId: "1269" };
    expect(subjectJobs(data, [saved, prior], 1)).toEqual({ active: [job], total: 2 });
    expect(subjectJobs(data, [saved, prior], 2).active).toHaveLength(2);
  });
  it("returns exact host, semester and code matches and preserves alternate mappings for the same section", () => {
    const rows = sectionRows(data, reports, {});
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ section: base, mappings: [simple, combined], subject: "CMIS", route: null });
  });
  it("retains partial results and distinguishes a failed host, pending host, unlisted subject and checked empty listing", () => {
    expect(coverage(other, "1272", reports, new Set())).toEqual([expect.stringMatching(/unavailable/i)]);
    expect(coverage(other, "1272", {}, new Set([hunterKey]))[0]).toContain("Checking sections");
    expect(coverage({ ...other, listed: false }, "1272", {}, new Set())[0]).toContain("Host college unavailable");
    expect(coverage({ ...other, host: { ...other.host, subjectIds: [] } }, "1272", {}, new Set())[0]).toContain("identifier unavailable");
    expect(coverage(other, "1272", { [hunterKey]: { ok: true, sections: [], sourceUrl: CLASS_SOURCE, checkedAt: data.checkedAt } }, new Set())[0])
      .toMatch(/No listed section.*Checked/);
    expect(coverage(simple, "1272", reports, new Set())[0]).toMatch(/1 listed section\. Checked/);
  });
  it("loads only saved sections from this term and keeps unresolved classes explicit", () => {
    const missing = { ...saved, classNumber: "55555" };
    expect(savedSchedule([saved, missing, { ...saved, termId: "1269" }], "1272", reports))
      .toEqual({ sections: [base], missing: [missing] });
  });
  it("keeps at most three subject lookups in flight and stops starting work after cancellation", async () => {
    const jobs = Array.from({ length: 14 }, (_, i) => ({ ...job, subject: `S${i}` }));
    let inflight = 0, peak = 0, started = 0;
    const controller = new AbortController();
    await checkSubjects(jobs, controller.signal, async () => {
      started++;
      peak = Math.max(peak, ++inflight);
      if (started === 5) controller.abort();
      await Promise.resolve();
      inflight--;
    });
    expect(peak).toBe(3);
    expect(started).toBe(5);
  });
  it("starts no requests for a mount discarded in the same turn", async () => {
    const controller = new AbortController();
    const started: string[] = [];
    const batch = checkSubjects([job], controller.signal, async (item) => { started.push(item.subject); });
    controller.abort();
    await batch;
    expect(started).toEqual([]);
  });
});
