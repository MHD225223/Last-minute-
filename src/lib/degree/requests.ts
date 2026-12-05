import type { SourceChoice } from "@/lib/cuny/types";
import { extractPage, redactedCourseLine } from "./extract";
import { isDegreeStatus, normalizeCode, validCredits, type DraftCourse, type DegreeStatus } from "./record";

export async function boundedJson(response: Response, limit: number): Promise<unknown> {
  if (!response.ok || !response.headers.get("content-type")?.includes("application/json") || !response.body)
    throw new Error("The service is unavailable.");
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let text = "", bytes = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) return JSON.parse(text + decoder.decode());
      bytes += value.byteLength;
      if (bytes > limit) throw new Error("The service response is too large.");
      text += decoder.decode(value, { stream: true });
    }
  } finally {
    void reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

export interface DegreeDirectory { colleges: SourceChoice[]; terms: SourceChoice[] }

function choices(value: unknown, ids: RegExp): SourceChoice[] {
  if (!Array.isArray(value) || !value.length || value.length > 150) throw new Error("The directory could not be read.");
  return value.map((entry) => {
    if (!entry || typeof entry.id !== "string" || !ids.test(entry.id) ||
      typeof entry.name !== "string" || !entry.name.trim() || entry.name.length > 100)
      throw new Error("A directory entry could not be read.");
    return { id: entry.id, name: entry.name.trim() };
  });
}

export async function loadDegreeDirectory(signal: AbortSignal): Promise<DegreeDirectory> {
  const data = await boundedJson(await fetch("/api/finder/directory", { signal }), 64_000);
  if (!data || typeof data !== "object" || !("colleges" in data) || !("terms" in data))
    throw new Error("The directory could not be read.");
  return { colleges: choices(data.colleges, /^[A-Z0-9]{1,8}$/), terms: choices(data.terms, /^\d{4}$/) };
}

export const MAX_AI_LINES = 20;
export interface CourseSuggestion {
  row: DraftCourse;
  status: DegreeStatus;
  credits: number | null;
  statusConfirmed: boolean;
  creditsConfirmed: boolean;
}

export function canApplyAuditChange(current: DraftCourse | undefined, proposed: CourseSuggestion) {
  return current === proposed.row && (current.status !== proposed.status || current.credits !== proposed.credits);
}

export async function organizeSelectedCourses(rows: DraftCourse[], signal: AbortSignal): Promise<CourseSuggestion[]> {
  if (!rows.length || rows.length > MAX_AI_LINES) throw new Error("Choose up to " + MAX_AI_LINES + " course excerpts.");
  const lines = rows.map(redactedCourseLine);
  if (lines.some((line) => !line)) throw new Error("Review the selected excerpts.");
  const data = await boundedJson(await fetch("/api/assistant/audit", {
    method: "POST", credentials: "same-origin", cache: "no-store", signal,
    headers: { "Content-Type": "application/json" }, body: JSON.stringify({ lines }),
  }), 24_000);
  if (data && typeof data === "object" && "mode" in data && data.mode === "builtin")
    throw new Error("Model organization is unavailable.");
  if (!data || typeof data !== "object" || !("items" in data) || !Array.isArray(data.items) || data.items.length > rows.length)
    throw new Error("The assistant returned an unreadable response.");
  const seen = new Set<number>();
  const suggestions: CourseSuggestion[] = rows.map((row) => ({
    row, status: row.status, credits: row.credits, statusConfirmed: false, creditsConfirmed: false,
  }));
  for (const item of data.items as unknown[]) {
    if (!item || typeof item !== "object" || !("line" in item) || typeof item.line !== "number" ||
      !Number.isInteger(item.line) || item.line < 0 || item.line >= rows.length || seen.has(item.line) ||
      !("code" in item) || typeof item.code !== "string" || !("status" in item) || !isDegreeStatus(item.status) ||
      !("credits" in item) || (item.credits !== null && !validCredits(item.credits)))
      throw new Error("The assistant could not match a suggestion to a selected line.");
    seen.add(item.line);
    const row = rows[item.line];
    if (!item.code.trim() && item.status === "unresolved" && item.credits === null) continue;
    if (normalizeCode(item.code) !== normalizeCode(row.code)) throw new Error("The returned course did not match the source.");
    const evidence = extractPage([lines[item.line]!], row.source.page ?? 1)[0];
    const creditsConfirmed = item.credits !== null && item.credits === evidence?.credits;
    const statusConfirmed = item.status !== "unresolved" && item.status === evidence?.status;
    suggestions[item.line] = {
      row, statusConfirmed, creditsConfirmed,
      status: statusConfirmed ? item.status : "unresolved",
      credits: creditsConfirmed ? item.credits : row.credits,
    };
  }
  return suggestions;
}
