export const statusLabels = {
  completed: "Completed",
  transfer: "Accepted transfer",
  "in-progress": "In progress",
  needed: "Needed",
  nonapplicable: "Nonapplicable",
  unresolved: "Unresolved",
} as const;

export type DegreeStatus = keyof typeof statusLabels;
export const MAX_COURSES = 200;
export const MAX_EXCERPT = 180;

export interface DegreeSource {
  kind: "manual" | "pdf";
  page: number | null;
  snippet: string;
}

export interface DegreeCourse {
  code: string;
  credits: number | null;
  status: DegreeStatus;
  /** null means unchecked, [] means the student confirmed no prerequisites. */
  prerequisites: string[] | null;
  source: DegreeSource;
}

export interface DraftCourse extends Omit<DegreeCourse, "prerequisites"> {
  key: string;
  prerequisiteText: string;
}

export interface DegreeProfile {
  college: string;
  collegeId: string;
  major: string;
  term: string;
  termId: string;
  load: number | null;
}

export interface ReviewedRecord {
  version: 1;
  reviewed: true;
  profile: DegreeProfile;
  courses: DegreeCourse[];
}

export const emptyProfile: DegreeProfile = {
  college: "", collegeId: "", major: "", term: "", termId: "", load: null,
};

export function isDegreeStatus(value: unknown): value is DegreeStatus {
  return typeof value === "string" && Object.hasOwn(statusLabels, value);
}

const subjectExclusions = /^(?:SPRING|SUMMER|FALL|AUTUMN|WINTER|TERM|SEMESTER|YEAR|PAGE|ID|EMPLID|STUDENT|NUMBER|CLASSES|CLASS|COURSES?|CREDITS?|GPA|GRADE|LEVEL|OPTION|REQUIREMENTS?|ROOM|DOB|SSN|PHONE|UNITS?|HOURS?|MINIMUM|SECTION|TOTAL|EARNED|APPLIED|STATUS|CATALOG|DEGREE|AUDIT|BLOCK|OF|IN|OR|AND|TO)$/;
export const coursePattern = String.raw`([A-Z][A-Z&]{0,9}(?:-[A-Z]{1,5})?)[ \t.-]*(\d{1,5}(?:\.\d{1,3})?[A-Z]{0,3})`;
const wholeCode = new RegExp("^" + coursePattern + "$");

export function normalizeCode(input: string): string | null {
  const match = wholeCode.exec(input.trim().toUpperCase());
  return match && !subjectExclusions.test(match[1]) ? match[1] + " " + match[2] : null;
}

export function validCredits(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 &&
    value <= 99.99 && Math.abs(value * 100 - Math.round(value * 100)) < 0.000001;
}

export function electiveQuestion(row: Pick<DegreeCourse, "status" | "source">): string | null {
  return row.status === "unresolved" && /\bfall[\s-]?through\b/i.test(row.source.snippet)
    ? "Ask your advisor whether this Fallthrough course can count as an elective." : null;
}

export function toDraft(course?: DegreeCourse): DraftCourse {
  const prerequisites = course?.prerequisites;
  return {
    key: crypto.randomUUID(),
    code: course?.code ?? "",
    credits: course?.credits ?? null,
    status: course?.status ?? "unresolved",
    prerequisiteText: prerequisites ? prerequisites.join(", ") || "None" : "",
    source: course?.source ?? { kind: "manual", page: null, snippet: "" },
  };
}

function parsePrerequisites(input: string): string[] | null {
  if (!input.trim()) return null;
  if (/^none$/i.test(input.trim())) return [];
  const parts = input.split(/\s*(?:[,;\n]|\band\b)\s*/i);
  const codes = parts.map(normalizeCode);
  if (parts.length > 20 || codes.some((code) => code === null))
    throw new Error("Enter required course codes separated by commas. Leave an unverified or alternative rule blank and note it in the source.");
  return [...new Set(codes.filter((code): code is string => code !== null))];
}

function academicText(value: string, max: number): string {
  if (typeof value !== "string" || value.length > max ||
    /[\w.+-]+@[\w.-]+\.\w+|\b\d{6,}\b|\b\d{3}[- ]\d{2}[- ]\d{4}\b|\b(?:EMPLID|student\s*ID)\b/i.test(value))
    throw new Error("Keep only a short academic description. Remove student identifiers and contact details.");
  return value.trim().replace(/\s+/g, " ");
}

export function reviewRecord(profile: DegreeProfile, rows: DraftCourse[]): ReviewedRecord {
  if (!rows.length || rows.length > MAX_COURSES)
    throw new Error("Review between 1 and " + MAX_COURSES + " academic entries.");
  if (profile.load !== null && (!validCredits(profile.load) || profile.load === 0))
    throw new Error("Enter a term load above zero and at most 99.99 credits, or leave it blank.");
  const college = academicText(profile.college, 100);
  const term = academicText(profile.term, 70);
  const courses = rows.map((row, i): DegreeCourse => {
    try {
      const code = normalizeCode(row.code);
      const snippet = academicText(row.source.snippet, MAX_EXCERPT);
      if (!code && (row.code.trim() || row.status !== "unresolved" || !snippet))
        throw new Error("Enter a subject and course number, or leave the code blank for an unresolved requirement with a source note.");
      if (!isDegreeStatus(row.status)) throw new Error("Choose a course status.");
      if (row.credits !== null && !validCredits(row.credits))
        throw new Error("Enter 0 to 99.99 credits or leave credits blank.");
      const { kind, page } = row.source;
      if (kind !== "pdf" && kind !== "manual") throw new Error("Check the source type.");
      if ((kind === "pdf" || page !== null) &&
        (page === null || !Number.isInteger(page) || page < 1 || page > 9999))
        throw new Error("Enter a valid source page.");
      return {
        code: code ?? "", status: row.status, credits: row.credits,
        prerequisites: parsePrerequisites(row.prerequisiteText),
        source: { kind, page, snippet },
      };
    } catch (error) {
      throw new Error("Entry " + (i + 1) + " — " + (error instanceof Error ? error.message : "Check the course fields."));
    }
  });
  return {
    version: 1, reviewed: true, courses,
    profile: {
      major: academicText(profile.major, 100), college, term, load: profile.load,
      collegeId: college && /^[A-Z0-9]{1,8}$/.test(profile.collegeId) ? profile.collegeId : "",
      termId: term && /^\d{4}$/.test(profile.termId) ? profile.termId : "",
    },
  };
}

export function finderHref(code: string, profile: DegreeProfile): string {
  const query = new URLSearchParams();
  if (profile.collegeId) query.set("college", profile.collegeId);
  query.set("q", code);
  if (profile.collegeId && profile.termId) query.set("term", profile.termId);
  return "/finder?" + query.toString();
}
