import { describe, expect, it } from "vitest";
import { actionHref, readAction, readFilters, resolveDirectory, returnHref } from "./actions";
import { type ChatRequest, sources } from "./contracts";
import { makeEvidence, sourceLinks } from "./evidence";
import { builtinReply } from "./guidance";
import { chatPayload, readChat, readFinder, readRecord } from "./input";

const record = { major: "Test program", remainingCredits: 6, terms: 2, neededCourses: ["TEST 101", "TEST 201"], flaggedCredits: 0,
  semesterPlan: [{ label: "First term", courses: ["TEST 101"], credits: 3 }, { label: "Second term", courses: ["TEST 201"], credits: 3 }] };
const section = { code: "TEST 101", college: "Test campus", seats: 0, format: "", meetings: [], source: sources.classes.url };

describe("consent and bounded evidence", () => {
  it("omits the browser summaries and drops unsolicited server context without opt-in", () => {
    expect(chatPayload("Explain my plan", "en", [], false, { record })).not.toHaveProperty("context");
    expect(readChat({ message: "Explain my plan", context: { record }, shareContext: false })).not.toHaveProperty("context");
    expect(readChat({ message: "Explain my plan", context: { record }, shareContext: "true" })).toBeNull();
  });
  it("picks only named fields and rejects the empty record sentinel", () => {
    expect(readRecord({ major: "", terms: 0, remainingCredits: null, flaggedCredits: null, neededCourses: [] })).toBeUndefined();
    const payload = chatPayload("Explain my plan", "en", ["one", "two", "three"], true, {
      record: { ...record, ...{ studentId: "secret", rawPdf: "secret" } },
    });
    expect(payload.previous).toEqual(["two", "three"]);
    expect(payload.context?.record).toEqual(record);
    expect(JSON.stringify(payload)).not.toContain("secret");
  });
  it("bounds proposed terms and removes incomplete or invalid groups", () => {
    const one = record.semesterPlan[0];
    expect(readRecord({ semesterPlan: Array(15).fill(one) })?.semesterPlan).toHaveLength(6);
    expect(readRecord({ semesterPlan: [{ ...one, credits: -1 }, { ...one, courses: ["a".repeat(60)] }] })).toBeUndefined();
    expect(readRecord({ semesterPlan: [{ ...one, raw: "private" }] })?.semesterPlan).toEqual([one]);
  });
  it("includes actual proposed groups or explicitly reports missing assignments", () => {
    const ask: ChatRequest = { message: "Explain my proposed semesters", language: "en", shareContext: true, context: { record } };
    const reply = builtinReply(ask, "unconfigured", null);
    expect(reply.blocks[0]).toMatchObject({ kind: "estimate", origin: "record", sources: ["degree"] });
    expect(reply.blocks[0].text).toContain("Second term · 3 credits — TEST 201");
    expect(builtinReply({ ...ask, shareContext: false }, "unconfigured", null).blocks[0].text).toMatch(/no shared record/i);
    expect(makeEvidence({ ...ask, context: { record: { ...record, semesterPlan: undefined } } }).planMissing.text).toMatch(/no course-to-term/);
  });
  it("canonicalizes verified listings and preserves incomplete information and real zero seats", () => {
    const rows = [
      { ...section, source: "https://globalsearch.cuny.edu/CFGlobalSearchTool/search.jsp?sid=sensitive#42" },
      { ...section, source: "https://globalsearch.cuny.edu.invalid/CFGlobalSearchTool/search.jsp" },
    ];
    const finder = readFinder({ course: "TEST", results: rows });
    expect(finder?.results.map((row) => row.source)).toEqual([sources.classes.url, null]);
    const facts = makeEvidence({ language: "en", message: "Compare", shareContext: true, context: { finder } });
    expect(facts.section1.text).toContain("Seats — 0");
    expect(facts.section2.text).toContain("no verified listing link");
    expect(facts.section2.text).toContain("Meetings — unreported");
  });
  it("accepts finder meeting strings with review reasons without exposing arbitrary fields", () => {
    const finder = readFinder({ results: [{ ...section, meetings: "Mo 10:00AM · Time needs confirmation", email: "private" }] });
    expect(finder?.results[0].meetings).toEqual(["Mo 10:00AM", "Time needs confirmation"]);
    expect(finder?.results[0]).not.toHaveProperty("email");
  });
  it("surfaces a published CUNY controller link while removing query data from other links", () => {
    const url = "https://globalsearch.cuny.edu/CFGlobalSearchTool/CFSearchToolController?class_number_searched=MjgyNTg%3D";
    const finder = readFinder({ results: [{ ...section, source: url }, { ...section, source: url + "&session=private" }] });
    const facts = makeEvidence({ language: "en", message: "Compare", shareContext: true, context: { finder } });
    expect(sourceLinks(facts.section1, "en")).toContainEqual({ title: "CUNY listing #1", url });
    expect(sourceLinks(facts.section2, "en")).toEqual([sources.classes]);
  });
  it("compares the requested positions or named colleges using the actual shared values", () => {
    const finder = readFinder({ results: ["North", "South", "East"].map((college, i) => ({ ...section, college, seats: i })) });
    for (const message of ["Compare seats for results 2 and 3", "Compare seats at South and East"]) {
      const reply = builtinReply({ message, language: "en", shareContext: true, context: { finder } }, "unconfigured", null);
      expect(reply.blocks[0].text).toContain("(South) — 1");
      expect(reply.blocks[0].text).toContain("(East) — 2");
      expect(reply.blocks[0].text).not.toContain("North");
    }
  });
  it.each([{ message: "" }, { message: "x".repeat(901) }, { message: "Here is %PDF-1.4" },
    { message: "My student ID is 123456789" }, { message: "Send mail to student@example.com" },
    { message: "Una pregunta", language: "n/a" }, { message: "Hello", previous: ["a", "b", "c"] },
    { message: "Hello", providerUrl: "https://elsewhere.invalid" }])("rejects out-of-contract chat input %#", (input) => {
    expect(readChat(input)).toBeNull();
  });
});

describe("reversible finder proposals", () => {
  const before = new URL("https://workspace.example/finder?q=TEST+101&term=1234&college=AA01&subject=TEST&course=123%2F1&priority=walking");
  it("merges only authorized edits, preserves a selected section and retains an exact undo target", () => {
    const path = actionHref({ kind: "filters", filters: { evening: "1", format: "online" } }, before);
    const next = new URL(path, before);
    expect(next.pathname).toBe("/finder");
    expect(next.searchParams.get("term")).toBe("1234");
    expect(next.searchParams.get("course")).toBe("123/1");
    expect(next.searchParams.get("priority")).toBe("walking");
    expect(next.searchParams.get("format")).toBe("online");
    expect(returnHref(before)).toBe(before.pathname + before.search);
    const cleared = actionHref({ kind: "filters", filters: { format: null } }, next);
    expect(new URL(cleared, before).searchParams.has("format")).toBe(false);
    const changed = actionHref({ kind: "filters", filters: { q: "TEST 202" } }, before);
    expect(new URL(changed, before).searchParams.has("course")).toBe(false);
  });
  it("does not import unrelated routes or query keys", () => {
    expect(actionHref({ kind: "filters", filters: { stepFree: "1" } }, new URL("https://local.test/degree?major=private"))).toBe("/finder?stepFree=1");
    expect(returnHref(new URL("https://local.test//elsewhere.example"))).toBe("/");
    expect(readAction({ kind: "navigate", path: "//elsewhere.example" })).toBeUndefined();
    expect(readAction({ kind: "navigate", path: "/degree" })).toEqual({ kind: "navigate", path: "/degree" });
  });
  it.each([{ target: "https://elsewhere.invalid" }, { evening: true }, { stepFree: "yes" }, { format: "remote" },
    { q: "math&next=/admin" }, { q: "%" }, { q: "a".repeat(81) }, { course: "1/1" }, {}])("rejects unauthorized patch %#", (patch) => {
    expect(readFilters(patch)).toBeNull();
  });
  it("uses exact or unique published directory choices, including Spanish term names", () => {
    const data = { colleges: [{ id: "A01", name: "North College" }, { id: "B01", name: "South College" }],
      terms: [{ id: "1234", name: "2031 Fall Term" }, { id: "1235", name: "2032 Fall Term" }] };
    expect(resolveDirectory({ college: "North", term: "otoño 2031" }, data)).toEqual({ college: "A01", term: "1234" });
    expect(resolveDirectory({ college: "College" }, data)).toBeNull();
    expect(resolveDirectory({ term: "Spring 2031" }, data)).toBeNull();
  });
});
