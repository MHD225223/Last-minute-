import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET as searchRoute } from "../../app/api/finder/route";
import { GET as directoryRoute } from "../../app/api/finder/directory/route";
import * as classes from "../cuny/service";
import * as transfer from "../cuny/transfer-service";
import type { TransferCourse } from "../cuny/transfer-parser";
import { findHomeCourse } from "./search";
import { CLASS_SOURCE, TRANSFER_SOURCE, type FinderInput } from "./types";

vi.mock("../cuny/service", () => ({ getDirectory: vi.fn(), getSections: vi.fn() }));
vi.mock("../cuny/transfer-service", () => ({
  getTransferColleges: vi.fn(), getTransferSubjects: vi.fn(), getTransferCourses: vi.fn(), getIncomingRules: vi.fn(),
}));

const city = { id: "CTY01", name: "City College" };
const baruch = { id: "BAR01", name: "Baruch College" };
const term = { id: "1272", name: "2027 Spring Term" };
const subjects = [{ id: "CSC", name: "Computer Science" }, { id: "CSE", name: "Computer Systems" }];
const courses = [
  { id: "045511/1", code: "CSC 10000", title: "Introduction to Programming and Computer Science" },
  { id: "200000/1", code: "CSC 211", title: "Programming II" },
];
const input: FinderInput = { college: city.id, term: term.id, q: "cSc10000", subject: "", course: "" };
const card = (college: typeof city, subject: string, ...codes: string[]): TransferCourse => ({
  collegeId: college.id, collegeName: college.name, courseCodes: codes, subjectIds: [subject], details: ["Credits: 3"],
});

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(classes.getDirectory).mockResolvedValue({
    colleges: [city, baruch], terms: [term], checkedAt: "2026-12-05T12:00:00Z", sourceUrl: CLASS_SOURCE,
  });
  vi.mocked(transfer.getTransferColleges).mockResolvedValue([city, baruch]);
  vi.mocked(transfer.getTransferSubjects).mockResolvedValue(subjects);
  vi.mocked(transfer.getTransferCourses).mockResolvedValue(courses);
  vi.mocked(transfer.getIncomingRules).mockResolvedValue({
    course: courses[0], checkedAt: "2026-12-05T12:00:00Z", effectiveDates: null,
    sourceUrl: "https://explorer.cuny.edu/receiving-course/045511/1",
    rules: [
      { home: [card(city, "CMSC", "CSC 10000", "CSC 99902")], hosts: [card(baruch, "CMIS", "CIS 2300", "CIS 3120")] },
      { home: [card(baruch, "CMIS", "CSC 10000")], hosts: [card(city, "CMSC", "CSC 10000")] },
      { home: [card(city, "CMSC", "CSC 10001")], hosts: [card(baruch, "CMIS", "CIS 2301")] },
      { home: [card(city, "CMSC", "CSC 10000")], hosts: [card(city, "CMSC", "CSC 10000")] },
    ],
  });
});

describe("official finder entry points", () => {
  it("returns exactly the home quick finder's public directory contract without subject queries", async () => {
    vi.mocked(transfer.getTransferColleges).mockRejectedValue(new Error("Transfer source unavailable"));
    expect(await (await directoryRoute()).json()).toEqual({ colleges: [city, baruch], terms: [term] });
    expect(transfer.getTransferColleges).not.toHaveBeenCalled();
    expect(transfer.getTransferSubjects).not.toHaveBeenCalled();
    expect(classes.getSections).not.toHaveBeenCalled();
  });
  it("reports directory outages without substituting course or term entries", async () => {
    vi.mocked(classes.getDirectory).mockRejectedValue(new Error("private upstream diagnostic"));
    const response = await directoryRoute();
    expect(response.status).toBe(503);
    expect(await response.text()).not.toContain("private upstream diagnostic");
  });
  it("rejects malformed and unlisted inputs before searching subjects", async () => {
    for (const query of ["college=BAD!&term=1272&q=CSC211", "college=CTY01&term=9999&q=CSC211"]) {
      expect((await searchRoute(new Request("http://localhost/api/finder?" + query))).status).toBe(400);
    }
    expect(transfer.getTransferSubjects).not.toHaveBeenCalled();
  });
  it.each(["cSc10000", " csc  10000 "])("resolves %s against the official catalog and preserves the directional combinations", async (q) => {
    const result = await findHomeCourse({ ...input, q });
    expect(transfer.getIncomingRules).toHaveBeenCalledWith(city.id, "CSC", courses[0].id);
    expect(result.kind).toBe("mapped");
    if (result.kind !== "mapped") throw Error("Expected a course");
    expect(result.mappings).toHaveLength(1);
    expect(result.mappings[0].host.courseCodes).toEqual(["CIS 2300", "CIS 3120"]);
    expect(result.mappings[0].home[0].courseCodes).toEqual(["CSC 10000", "CSC 99902"]);
    expect(result.mappings[0].host.subjectIds).toEqual(["CMIS"]);
    expect(result.sourceUrl).toContain("/receiving-course/045511/1");
    expect(classes.getSections).not.toHaveBeenCalled();
  });
  it("resolves a three-digit catalog number without padding or substituting another catalog number", async () => {
    await findHomeCourse({ ...input, q: "csc211" });
    expect(transfer.getIncomingRules).toHaveBeenCalledWith(city.id, "CSC", courses[1].id);
    vi.mocked(transfer.getIncomingRules).mockClear();
    expect((await findHomeCourse({ ...input, q: "csc0211" })).kind).toBe("courses");
    expect(transfer.getIncomingRules).not.toHaveBeenCalled();
  });
  it("asks for a subject for a title or ambiguous prefix, then offers only official home courses", async () => {
    for (const q of ["Programming", "cs211"])
      expect(await findHomeCourse({ ...input, q })).toMatchObject({ kind: "subjects", subjects });
    expect(transfer.getTransferCourses).not.toHaveBeenCalled();
    expect(await findHomeCourse({ ...input, subject: "CSC", q: "Programming II" })).toMatchObject({
      kind: "courses", courses: [courses[1]],
    });
    expect(await findHomeCourse({ ...input, subject: "CSC", q: "cs211" })).toMatchObject({
      kind: "courses", courses: [courses[1]],
    });
    expect(transfer.getIncomingRules).not.toHaveBeenCalled();
  });
  it("requires a selection for duplicate official codes and refuses a stale course ID", async () => {
    const second = { ...courses[0], id: "045511/2" };
    vi.mocked(transfer.getTransferCourses).mockResolvedValue([...courses, second]);
    expect((await findHomeCourse(input)).kind).toBe("courses");
    expect((await findHomeCourse({ ...input, course: courses[1].id })).kind).toBe("courses");
    await findHomeCourse({ ...input, course: second.id });
    expect(transfer.getIncomingRules).toHaveBeenCalledOnce();
    expect(transfer.getIncomingRules).toHaveBeenCalledWith(city.id, "CSC", second.id);
  });
  it("does not convert a transfer outage into a successful zero-result search", async () => {
    vi.mocked(transfer.getIncomingRules).mockRejectedValue(new Error(TRANSFER_SOURCE));
    const result = await searchRoute(new Request("http://localhost/api/finder?college=CTY01&term=1272&q=CSC10000"));
    expect(result.status).toBe(503);
    expect(await result.json()).toHaveProperty("error");
  });
});
