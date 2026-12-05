import type { TransferCourse } from "../cuny/transfer-parser";
import type { CunySection, SourceChoice } from "../cuny/types";
import type { MobilitySummary } from "../mobility/types";

export const TRANSFER_SOURCE = "https://explorer.cuny.edu/course-transfer";
export const CLASS_SOURCE = "https://globalsearch.cuny.edu/CFGlobalSearchTool/search.jsp";
export const HOST_BATCH = 6;

export interface FinderDirectory {
  colleges: SourceChoice[];
  terms: SourceChoice[];
}

export interface FinderInput {
  college: string;
  term: string;
  q: string;
  subject: string;
  course: string;
}

export interface CourseChoice {
  id: string;
  code: string;
  title: string;
}

export interface Mapping {
  id: string;
  host: TransferCourse;
  home: TransferCourse[];
  listed: boolean;
}

export interface MappedCourse {
  kind: "mapped";
  course: CourseChoice;
  college: SourceChoice;
  term: SourceChoice;
  mappings: Mapping[];
  sourceUrl: string;
  checkedAt: string;
}

export type FinderResponse =
  | { kind: "subjects"; subjects: SourceChoice[]; message: string }
  | { kind: "courses"; courses: CourseChoice[]; subject: SourceChoice; message: string }
  | MappedCourse;

export interface SubjectJob {
  college: string;
  term: string;
  subject: string;
}

export type SubjectReport =
  | { ok: true; sections: CunySection[]; checkedAt: string; sourceUrl: string }
  | { ok: false };

export type Reports = Record<string, SubjectReport | undefined>;

export type RouteEstimate = MobilitySummary;

export interface FinderRow {
  section: CunySection;
  subject: string;
  mappings: Mapping[];
  route: RouteEstimate | null;
}

export function compactCode(value: string) {
  return value.normalize("NFKC").replace(/\s+/g, "").toUpperCase();
}

export function homeAward(mapping: Mapping) {
  return mapping.home.flatMap((home) => home.courseCodes).join(" + ");
}

export function jobKey(job: SubjectJob) {
  return JSON.stringify([job.college, job.term, job.subject]);
}
