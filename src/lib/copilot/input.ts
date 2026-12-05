import {
  isObject, sources, type AcademicContext, type ChatRequest, type FinderContext,
  type RecordContext,
} from "./contracts";

export const messageLimit = 900;
export const maxResults = 8;
const privateDetail = /%PDF-|data:(?:application\/pdf|[^,]+;base64),|-----BEGIN [A-Z ]*PRIVATE KEY-----|\b(?:emplid|student\s*id|ssn|social security)\s*[:#=\-]?\s*\d|\b\d{3}-\d{2}-\d{4}\b|\b\d{8,}\b|[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/i;

export function singleLine(value: unknown, max: number): string | null {
  if (typeof value !== "string" || value.length > max || /[\p{Cc}\p{Cf}<>]/u.test(value) || privateDetail.test(value)) return null;
  return value.trim().replace(/\s+/g, " ") || null;
}

function shortList(value: unknown, limit: number, width: number): string[] {
  const list = typeof value === "string" ? [value] : Array.isArray(value) ? value : [];
  return list.slice(0, limit).flatMap((entry) => singleLine(entry, width) ?? []);
}

function numberInRange(value: unknown, max: number): number | null {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= max ? value : null;
}

export function listingSource(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 600) return null;
  try {
    const url = new URL(value);
    if (url.origin !== "https://globalsearch.cuny.edu" || url.username || url.password) return null;
    if (url.pathname === "/CFGlobalSearchTool/CFSearchToolController") {
      const id = url.searchParams.get("class_number_searched");
      if (id && /^[A-Za-z0-9+/]{2,12}={0,2}$/.test(id) && /^\d{1,6}$/.test(atob(id)) &&
        url.searchParams.size === 1) return url.origin + url.pathname + "?" + new URLSearchParams({ class_number_searched: id });
      return sources.classes.url;
    }
    if (["/CFGlobalSearchTool/", "/CFGlobalSearchTool/search.jsp"].includes(url.pathname)) return sources.classes.url;
  } catch { /* Missing provenance stays missing. */ }
  return null;
}

export function readFinder(value: unknown): FinderContext | undefined {
  if (!isObject(value) || !Array.isArray(value.results)) return;
  const results: FinderContext["results"] = [];
  for (const row of value.results.slice(0, maxResults)) {
    if (!isObject(row)) continue;
    const code = singleLine(row.code, 160);
    const college = singleLine(row.college, 90);
    if (!code || !college) continue;
    results.push({
      code, college, format: singleLine(row.format, 55) ?? "",
      seats: numberInRange(row.seats, 5000) ?? singleLine(row.seats, 45),
      meetings: shortList(typeof row.meetings === "string" ? row.meetings.slice(0, 960).split(" · ") : row.meetings, 6, 160),
      source: listingSource(row.source),
    });
  }
  return { course: singleLine(value.course, 80) ?? "", results };
}

export function readRecord(value: unknown): RecordContext | undefined {
  if (!isObject(value)) return;
  const termNames = shortList(value.terms, 8, 35);
  const semesterPlan: NonNullable<RecordContext["semesterPlan"]> = [];
  if (Array.isArray(value.semesterPlan)) {
    for (const term of value.semesterPlan.slice(0, 6)) {
      if (!isObject(term) || !Array.isArray(term.courses) || term.courses.length > 12) continue;
      const label = singleLine(term.label, 55);
      const courses = shortList(term.courses, 12, 32);
      const credits = numberInRange(term.credits, 100);
      if (label && courses.length && courses.length === term.courses.length && credits !== null) semesterPlan.push({ label, courses, credits });
    }
  }
  const record: RecordContext = {
    major: singleLine(value.major, 90),
    remainingCredits: numberInRange(value.remainingCredits, 600),
    terms: numberInRange(value.terms, 60) ?? (termNames.length ? termNames : null),
    neededCourses: shortList(value.neededCourses, 12, 45),
    flaggedCredits: numberInRange(value.flaggedCredits, 600),
    ...(semesterPlan.length ? { semesterPlan } : {}),
  };
  if (record.major || record.remainingCredits !== null || (record.terms !== null && record.terms !== 0) ||
    record.neededCourses.length || record.flaggedCredits !== null || semesterPlan.length) return record;
}

export function readContext(value: unknown): AcademicContext {
  if (!isObject(value)) return {};
  return { finder: readFinder(value.finder), record: readRecord(value.record) };
}

export function readChat(value: unknown): ChatRequest | null {
  if (!isObject(value) || Object.keys(value).some((key) =>
    !["message", "language", "previous", "shareContext", "context"].includes(key))) return null;
  const message = singleLine(value.message, messageLimit);
  if (!message || (value.language !== undefined && value.language !== "en" && value.language !== "es")) return null;
  if (value.shareContext !== undefined && typeof value.shareContext !== "boolean") return null;
  if (value.previous !== undefined && (!Array.isArray(value.previous) || value.previous.length > 2 ||
    value.previous.some((item) => !singleLine(item, messageLimit)))) return null;
  return {
    message, language: value.language === "es" ? "es" : "en",
    previous: shortList(value.previous, 2, messageLimit),
    ...(value.shareContext === true ? { shareContext: true, context: readContext(value.context) } : {}),
  };
}

/** Construct the browser payload separately from the displayed conversation and any cached summaries. */
export function chatPayload(message: string, language: ChatRequest["language"], previous: string[],
  shareContext: boolean, context: AcademicContext): ChatRequest {
  return { message, language, previous: previous.slice(-2),
    ...(shareContext ? { shareContext: true, context: readContext(context) } : {}) };
}
