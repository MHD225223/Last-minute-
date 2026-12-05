import type { PDFPageProxy } from "pdfjs-dist";
import type { TextContent } from "pdfjs-dist/types/src/display/api";
import { extractPage } from "./extract";
import { MAX_COURSES, type DegreeCourse } from "./record";

export const MAX_PDF_MB = 10;
export const MAX_PDF_PAGES = 40;

export class DegreePdfError extends Error {}

async function readPage(page: PDFPageProxy, budget: { characters: number }, signal: AbortSignal) {
  const reader = (page.streamTextContent() as ReadableStream<TextContent>).getReader();
  const lines: string[] = [];
  let words: string[] = [];
  let baseline: number | undefined;
  let items = 0;
  function finishLine() {
    if (words.length) lines.push(words.join(" "));
    words = [];
  }
  try {
    while (true) {
      signal.throwIfAborted();
      const { done, value } = await reader.read();
      if (done) break;
      items += value.items.length;
      if (items > 20_000) throw new DegreePdfError("This page exceeds the text limit. Enter the relevant courses manually.");
      for (const item of value.items) {
        if (!("str" in item)) continue;
        budget.characters += item.str.length;
        if (budget.characters > 400_000) throw new DegreePdfError("This PDF exceeds the text limit. Enter the relevant courses manually.");
        const y = item.transform[5];
        if (baseline !== undefined && Math.abs(y - baseline) > 2) finishLine();
        baseline = y;
        if (item.str.trim()) words.push(item.str.trim());
        if (item.hasEOL) finishLine();
      }
    }
    finishLine();
    return lines;
  } finally {
    void reader.cancel().catch(() => {});
    reader.releaseLock();
    page.cleanup();
  }
}

export async function readDegreePdf(file: File, signal: AbortSignal) {
  if (!file.size || file.size > MAX_PDF_MB * 1024 * 1024)
    throw new DegreePdfError("Choose a nonempty PDF up to " + MAX_PDF_MB + " MB, or enter your courses manually.");
  const data = new Uint8Array(await file.arrayBuffer());
  if (!new TextDecoder().decode(data.subarray(0, 1024)).includes("%PDF-"))
    throw new DegreePdfError("This file could not be recognized as a PDF. Choose a PDF or use manual entry.");
  signal.throwIfAborted();
  const pdfjs = await import("pdfjs-dist");
  signal.throwIfAborted();
  pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
  const task = pdfjs.getDocument({
    data, verbosity: 0, useWorkerFetch: false, useSystemFonts: false, useWasm: false,
    disableAutoFetch: true, disableStream: true, disableRange: true,
  });
  const destroy = () => { void task.destroy().catch(() => {}); };
  signal.addEventListener("abort", destroy, { once: true });
  try {
    const document = await task.promise;
    if (document.numPages > MAX_PDF_PAGES)
      throw new DegreePdfError("Choose a PDF with up to " + MAX_PDF_PAGES + " pages, or enter the relevant courses manually.");
    const courses: DegreeCourse[] = [];
    const pagesWithoutText: number[] = [];
    const pagesWithoutEntries: number[] = [];
    const budget = { characters: 0 };
    for (let page = 1; page <= document.numPages; page++) {
      signal.throwIfAborted();
      const lines = await readPage(await document.getPage(page), budget, signal);
      const entries = extractPage(lines, page);
      if (!lines.length) pagesWithoutText.push(page);
      else if (!entries.length) pagesWithoutEntries.push(page);
      courses.push(...entries);
      if (courses.length > MAX_COURSES)
        throw new DegreePdfError("This audit has more than " + MAX_COURSES + " entries. Use a shorter PDF or enter your relevant courses manually.");
    }
    return { courses, pages: document.numPages, pagesWithoutText, pagesWithoutEntries };
  } catch (error) {
    signal.throwIfAborted();
    if (error instanceof DegreePdfError) throw error;
    if (error instanceof Error && error.name === "PasswordException")
      throw new DegreePdfError("This PDF requires a password. Choose an unlocked copy or enter the courses manually.");
    throw new DegreePdfError("The PDF could not be read. Try a text-based PDF or enter the courses manually.");
  } finally {
    signal.removeEventListener("abort", destroy);
    if (!signal.aborted) destroy();
  }
}
