import { afterEach, describe, expect, it, vi } from "vitest";
import { MAX_ORDER_COURSES, requestDegreeOrder } from "./order";
import { planDegree } from "./plan";
import { emptyProfile, reviewRecord, toDraft, type DegreeStatus } from "./record";

function entry(code: string, credits: number | null, prerequisites: string[] | null = [], status: DegreeStatus = "needed") {
  return toDraft({ code, credits, prerequisites, status, source: { kind: "manual", page: 4, snippet: "Private advisor note" } });
}
const makeRecord = () => reviewRecord({ ...emptyProfile, major: "English", college: "City College", collegeId: "CTY01", term: "Spring 2027", load: 3 }, [
  entry("MAT 101", 3), entry("ENG 101", 2, ["ENG 100"]), entry("HIS 101", 1, null), entry("MAT 201", 3, ["MAT 101"]),
  entry("BIO 201", null), entry("ENG 100", 3, [], "in-progress"), entry("ART 110", 2, [], "nonapplicable"),
]);
const signal = () => new AbortController().signal;
const model = (order: string[]) => ({ mode: "model", provider: "OpenAI", basis: "lighter", order });
afterEach(() => vi.unstubAllGlobals());

describe("model-assisted course ordering", () => {
  it("sends only schedulable course fields and load and recalculates the full reviewed plan", async () => {
    const record = makeRecord();
    const fetcher = vi.fn().mockResolvedValue(Response.json(model(["HIS 101", "MAT 201", "ENG 101"])));
    vi.stubGlobal("fetch", fetcher);
    const result = await requestDegreeOrder(record, "lighter", "", signal());
    const [url, options] = fetcher.mock.calls[0];
    expect(url).toBe("/api/assistant/plan");
    expect(JSON.parse(options.body)).toEqual({ priority: "lighter", load: 3, courses: [
      { code: "MAT 101", credits: 3, prerequisites: [] }, { code: "ENG 101", credits: 2, prerequisites: ["ENG 100"] },
      { code: "HIS 101", credits: 1, prerequisites: null }, { code: "MAT 201", credits: 3, prerequisites: ["MAT 101"] },
    ] });
    expect(options.body).not.toMatch(/English|Private|source|page|CTY01|BIO 201|ART 110/);
    expect(planDegree(record).terms[0].courses.map((p) => p.course.code)).toEqual(["MAT 101"]);
    expect(result.plan.terms.map((t) => [t.credits, t.courses.map((p) => p.course.code)])).toEqual([
      [3, ["HIS 101", "ENG 101"]], [3, ["MAT 101"]], [3, ["MAT 201"]],
    ]);
    expect(result.plan.terms[0].courses[0].conditions.join()).toContain("Check the prerequisites");
    expect(result.plan.terms[0].courses[1].conditions.join()).toContain("Pass ENG 100");
    expect(result.plan.held.map((r) => r.course.code)).toEqual(["BIO 201"]);
    expect(result.record.courses.every((c) => record.courses.includes(c))).toBe(true);
  });
  it("keeps only selected codes, appends omissions and caps large selections while preserving the other entries", async () => {
    const rows = Array.from({ length: MAX_ORDER_COURSES + 2 }, (_, i) => entry("ART " + (100 + i), 1));
    const record = reviewRecord(emptyProfile, rows);
    const fetcher = vi.fn().mockResolvedValue(Response.json(model(["BIO 111", "ART 105", "ART 105", "ART 141"])));
    vi.stubGlobal("fetch", fetcher);
    const result = await requestDegreeOrder(record, "lighter", "", signal());
    expect(JSON.parse(fetcher.mock.calls[0][1].body).courses).toHaveLength(MAX_ORDER_COURSES);
    expect(result.record.courses.slice(0, 3).map((r) => r.code)).toEqual(["ART 105", "ART 100", "ART 101"]);
    expect(result.record.courses.slice(MAX_ORDER_COURSES)).toEqual(record.courses.slice(MAX_ORDER_COURSES));
    expect(result.record.courses).toHaveLength(rows.length);
  });
  it("only sends a focus course when selected and rejects a held target before sending", async () => {
    const record = makeRecord();
    const fetcher = vi.fn().mockResolvedValue(Response.json({ ...model(["MAT 101"]), basis: "course" }));
    vi.stubGlobal("fetch", fetcher);
    await expect(requestDegreeOrder(record, "course", "BIO 201", signal())).rejects.toThrow();
    expect(fetcher).not.toHaveBeenCalled();
    await requestDegreeOrder(record, "course", "MAT 201", signal());
    expect(JSON.parse(fetcher.mock.calls[0][1].body)).toMatchObject({ priority: "course", course: "MAT 201" });
  });
  it("preserves the current plan when the model fails, returns unfamiliar codes, or returns an unrelated basis", async () => {
    const record = makeRecord();
    const original = JSON.stringify(record);
    for (const response of [Response.json({ ...model(["MAT 101"]), mode: "builtin" }), Response.json({ ...model(["MAT 101"]), basis: "course" }),
      Response.json(model(["BIO 201"])), Response.json(model([])), new Response(null, { status: 503 })]) {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response));
      await expect(requestDegreeOrder(record, "lighter", "", signal())).rejects.toThrow();
      expect(JSON.stringify(record)).toBe(original);
    }
  });
});
