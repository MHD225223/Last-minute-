import { readSavedSections, type SavedSection } from "../cuny/saved";
import type { CunySection } from "../cuny/types";
import { normalizeCode } from "../degree/record";
import { meetingsConflict } from "../schedule/conflicts";

export interface WorkBlock {
  /** Entries saved before class times were supported have no kind and represent work. */
  kind?: "class" | "work";
  courseCode?: string;
  weekday: number;
  start: string;
  end: string;
}

export function blocksKey(term: string) {
  return `pathpilot-finder-work-blocks-v1:${term}`;
}

export function validBlock(value: unknown): value is WorkBlock {
  if (!value || typeof value !== "object") return false;
  const item = value as Partial<WorkBlock>;
  const clock = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
  if (item.kind !== undefined && item.kind !== "class" && item.kind !== "work") return false;
  if (item.courseCode !== undefined && (item.kind !== "class" || typeof item.courseCode !== "string"
    || item.courseCode.length > 32 || !normalizeCode(item.courseCode))) return false;
  return Number.isInteger(item.weekday) && item.weekday! >= 0 && item.weekday! <= 6
    && typeof item.start === "string" && clock.test(item.start)
    && typeof item.end === "string" && clock.test(item.end) && item.start < item.end;
}

export function readBlocks(raw: string | null): WorkBlock[] {
  if (!raw) return [];
  const value: unknown = JSON.parse(raw);
  if (!Array.isArray(value) || value.length > 32 || !value.every(validBlock))
    throw new Error("The weekly schedule could not be read.");
  return value.map(({ weekday, start, end, kind, courseCode }) => ({
    weekday, start, end,
    ...(kind && { kind }),
    ...(courseCode && { courseCode: normalizeCode(courseCode)! }),
  }));
}

/** Compare the section's dated meetings with this term's recurring local class and work times. */
export function weeklyConflict(section: CunySection, blocks: WorkBlock[]): string | null {
  const conflicts = blocks.filter((block) => section.meetings.some((meeting) =>
    meetingsConflict(meeting, { ...meeting, weekday: block.weekday, start: block.start, end: block.end }) === true));
  if (!conflicts.length) return null;
  const classes = conflicts.filter((block) => block.kind === "class");
  const reasons: string[] = [];
  if (classes.length) {
    const codes = [...new Set(classes.flatMap((block) => block.courseCode ? [block.courseCode] : []))].sort();
    const label = codes.length > 1 ? "existing classes" : "an existing class";
    reasons.push(codes.length ? `${label} (${codes.join(", ")})` : label);
  }
  if (conflicts.some((block) => block.kind !== "class")) reasons.push("a work block");
  return `Overlaps ${reasons.join(" and ")}`;
}

export function sameSelection(a: SavedSection, b: SavedSection) {
  return a.termId === b.termId && a.collegeId === b.collegeId && a.classNumber === b.classNumber;
}

export function addSelection(raw: string | null, reference: SavedSection) {
  const saved = readSavedSections(raw);
  if (saved.some((item) => sameSelection(item, reference))) return saved;
  if (saved.length >= 12) throw new Error("Your semester holds 12 sections. Remove a section in My semester to add another.");
  return readSavedSections(JSON.stringify([...saved, reference]));
}
