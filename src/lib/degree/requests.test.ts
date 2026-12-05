import { afterEach, describe, expect, it, vi } from "vitest";
import { extractPage } from "./extract";
import { canApplyAuditChange, MAX_AI_LINES, loadDegreeDirectory, organizeSelectedCourses } from "./requests";
import { toDraft } from "./record";

const signal = () => new AbortController().signal;
const sourceRows = () => extractPage(["Needed: MAT 101, 3 credits", "Completed: ENG 100, 4 credits"], 7).map(toDraft);
afterEach(() => vi.unstubAllGlobals());

describe("bounded selected-line organization", () => {
  it("sends only the selected redacted excerpt and ties suggestions to its original zero-based line", async () => {
    const rows = sourceRows();
    rows[1].source.snippet += " private@example.org";
    const fetcher = vi.fn().mockResolvedValue(Response.json({ items: [{ line: 0, code: "ENG100", status: "completed", credits: 4 }] }));
    vi.stubGlobal("fetch", fetcher);
    expect(await organizeSelectedCourses([rows[1]], signal())).toEqual([{ row: rows[1], status: "completed", credits: 4, statusConfirmed: true, creditsConfirmed: true }]);
    const [url, options] = fetcher.mock.calls[0];
    expect(url).toBe("/api/assistant/audit");
    expect(JSON.parse(options.body)).toEqual({ lines: ["ENG 100 | Completed | 4 credits"] });
    expect(options.body).not.toMatch(/page|private|MAT 101/);
  });
  it("rejects empty selections, manual free text and oversized requests before sending", async () => {
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);
    for (const rows of [[], [toDraft()], Array.from({ length: MAX_AI_LINES + 1 }, () => sourceRows()[0])])
      await expect(organizeSelectedCourses(rows, signal())).rejects.toThrow();
    expect(fetcher).not.toHaveBeenCalled();
  });
  it("cannot introduce course codes, source-less credits, or an unsupported completion", async () => {
    const [row] = sourceRows();
    const fetcher = vi.fn()
      .mockResolvedValueOnce(Response.json({ items: [{ line: 0, code: "MAT 201", status: "needed", credits: 3 }] }))
      .mockResolvedValueOnce(Response.json({ items: [{ line: 0, code: "MAT 101", status: "completed", credits: 45 }] }));
    vi.stubGlobal("fetch", fetcher);
    await expect(organizeSelectedCourses([row], signal())).rejects.toThrow(/match/);
    expect(await organizeSelectedCourses([row], signal())).toEqual([{ row, status: "unresolved", credits: 3, statusConfirmed: false, creditsConfirmed: false }]);
  });
  it("keeps a completed three-credit row intact when the model cannot confirm it, including after a later draft edit", async () => {
    const [row] = extractPage(["ENG 101 Completed 3 credits"], 2).map(toDraft);
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ items: [{ line: 0, code: "ENG 101", status: "unresolved", credits: null }] })));
    const [suggested] = await organizeSelectedCourses([row], signal());
    expect(row).toMatchObject({ status: "completed", credits: 3 });
    expect(suggested).toMatchObject({ status: "unresolved", credits: 3, statusConfirmed: false, creditsConfirmed: false });
    expect(canApplyAuditChange(row, suggested)).toBe(true);
    expect(canApplyAuditChange({ ...row, credits: 4 }, suggested)).toBe(false);
    expect(canApplyAuditChange(undefined, suggested)).toBe(false);
  });
  it("reports unmatched lines individually and preserves their existing draft fields", async () => {
    const rows = sourceRows();
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ items: [{ line: 1, code: "", status: "unresolved", credits: null }] })));
    const result = await organizeSelectedCourses(rows, signal());
    expect(result.map((s) => [s.status, s.credits, s.statusConfirmed, s.creditsConfirmed])).toEqual([["needed", 3, false, false], ["completed", 4, false, false]]);
    expect(result.every((s) => !canApplyAuditChange(s.row, s))).toBe(true);
  });
  it("rejects repeated indices, out-of-range lines, oversized responses, and unavailable models", async () => {
    const rows = sourceRows();
    const item = { line: 0, code: "MAT 101", status: "needed", credits: 3 };
    for (const response of [Response.json({ items: [item, item] }), Response.json({ items: [{ ...item, line: 4 }] }),
      Response.json({ items: [], extra: "x".repeat(25_000) }), Response.json({ items: [], mode: "builtin" }), new Response(null, { status: 503 })]) {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response));
      await expect(organizeSelectedCourses(rows, signal())).rejects.toThrow();
    }
  });
});

describe("official finder directory", () => {
  it("uses the finder directory without sending academic fields and accepts only typed IDs", async () => {
    const directory = { colleges: [{ id: "CTY01", name: "City College" }], terms: [{ id: "1272", name: "2027 Spring Term" }] };
    const fetcher = vi.fn().mockResolvedValueOnce(Response.json(directory)).mockResolvedValueOnce(Response.json({ ...directory, terms: [{ id: "unknown", name: "Fall" }] }));
    vi.stubGlobal("fetch", fetcher);
    const requestSignal = signal();
    expect(await loadDegreeDirectory(requestSignal)).toEqual(directory);
    expect(fetcher).toHaveBeenCalledWith("/api/finder/directory", { signal: requestSignal });
    await expect(loadDegreeDirectory(signal())).rejects.toThrow();
  });
});
