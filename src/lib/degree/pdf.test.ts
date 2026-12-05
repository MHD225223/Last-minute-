import { beforeEach, describe, expect, it, vi } from "vitest";
import { MAX_PDF_MB, MAX_PDF_PAGES, readDegreePdf } from "./pdf";

const engine = vi.hoisted(() => ({ getDocument: vi.fn(), GlobalWorkerOptions: { workerSrc: "" } }));
vi.mock("pdfjs-dist", () => engine);

const file = () => new File(["%PDF-1.7"], "audit.pdf", { type: "application/pdf" });
const signal = () => new AbortController().signal;
function page(items: { str: string; hasEOL: boolean; transform: number[] }[]) {
  return {
    streamTextContent: () => new ReadableStream({ start(c) { c.enqueue({ items }); c.close(); } }),
    cleanup: vi.fn(),
  };
}
const token = (str: string, y: number, hasEOL = false) => ({ str, transform: [1, 0, 0, 1, 0, y], hasEOL });
beforeEach(() => engine.getDocument.mockReset());

describe("bounded browser PDF input", () => {
  it("rejects empty, oversized and non-PDF files before loading a document", async () => {
    for (const input of [new File([], "empty.pdf"), new File([new Uint8Array(MAX_PDF_MB * 1024 * 1024 + 1)], "large.pdf"), new File(["other"], "wrong.pdf")])
      await expect(readDegreePdf(input, signal())).rejects.toThrow(/PDF/);
    expect(engine.getDocument).not.toHaveBeenCalled();
  });
  it("enforces the page limit and releases the worker without walking excess pages", async () => {
    const destroy = vi.fn().mockResolvedValue(undefined);
    const getPage = vi.fn();
    engine.getDocument.mockReturnValue({ promise: Promise.resolve({ numPages: MAX_PDF_PAGES + 1, getPage }), destroy });
    await expect(readDegreePdf(file(), signal())).rejects.toThrow(/pages/);
    expect(getPage).not.toHaveBeenCalled();
    expect(destroy).toHaveBeenCalledOnce();
  });
  it("reconstructs visual lines, retains page references, distinguishes scans and releases per-page text", async () => {
    const pages = [page([token("Needed:", 400), token("ENG 101", 400), token("3 credits", 400), token("Fallthrough Courses", 380, true),
      token("ART 110", 360), token("Drawing A 2.00 Fall 2025", 360)]), page([]), page([token("Student advisement", 400)])];
    const destroy = vi.fn().mockResolvedValue(undefined);
    engine.getDocument.mockReturnValue({ promise: Promise.resolve({ numPages: 3, getPage: async (n: number) => pages[n - 1] }), destroy });
    const result = await readDegreePdf(file(), signal());
    expect(result.courses.map((row) => [row.code, row.status, row.source.page])).toEqual([["ENG 101", "needed", 1], ["ART 110", "unresolved", 1]]);
    expect(result.pagesWithoutText).toEqual([2]);
    expect(result.pagesWithoutEntries).toEqual([3]);
    expect(engine.getDocument.mock.calls[0][0]).toMatchObject({ data: expect.any(Uint8Array), useWorkerFetch: false });
    expect(engine.getDocument.mock.calls[0][0]).not.toHaveProperty("url");
    expect(pages.every((p) => p.cleanup.mock.calls.length === 1)).toBe(true);
    expect(destroy).toHaveBeenCalledOnce();
  });
  it("bounds expanded text and turns password errors into manual-entry guidance", async () => {
    const huge = page([token("x".repeat(400_001), 64)]);
    const destroy = vi.fn().mockResolvedValue(undefined);
    engine.getDocument.mockReturnValue({ promise: Promise.resolve({ numPages: 1, getPage: async () => huge }), destroy });
    await expect(readDegreePdf(file(), signal())).rejects.toThrow(/text limit/);
    expect(huge.cleanup).toHaveBeenCalledOnce();
    engine.getDocument.mockReturnValue({ promise: Promise.reject(Object.assign(new Error("private metadata"), { name: "PasswordException" })), destroy });
    await expect(readDegreePdf(file(), signal())).rejects.toThrow(/unlocked copy/);
  });
});
