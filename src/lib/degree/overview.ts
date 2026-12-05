import { degreeTermLabel, planDegree, type DegreeOverview } from "./plan";
import { MAX_COURSES, isDegreeStatus, reviewRecord, type DegreeProfile, type DraftCourse, type ReviewedRecord } from "./record";

export { degreeTermLabel } from "./plan";

const SESSION_KEY = "pathpilot.degree.reviewed.v1";
const object = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

function decodeReviewed(raw: string | null): ReviewedRecord | null {
  if (!raw || raw.length > 250_000) return null;
  const data: unknown = JSON.parse(raw);
  if (!object(data) || data.version !== 1 || data.reviewed !== true || !object(data.profile) ||
    !Array.isArray(data.courses) || !data.courses.length || data.courses.length > MAX_COURSES) return null;
  const p = data.profile;
  if (typeof p.college !== "string" || typeof p.collegeId !== "string" || typeof p.major !== "string" ||
    typeof p.term !== "string" || typeof p.termId !== "string" || (p.load !== null && typeof p.load !== "number")) return null;
  const profile: DegreeProfile = { college: p.college, collegeId: p.collegeId, major: p.major, term: p.term, termId: p.termId, load: p.load };
  const rows: DraftCourse[] = [];
  for (const course of data.courses) {
    if (!object(course) || typeof course.code !== "string" || !isDegreeStatus(course.status) ||
      (course.credits !== null && typeof course.credits !== "number") || !object(course.source)) return null;
    const { kind, page, snippet } = course.source;
    if ((kind !== "manual" && kind !== "pdf") || (page !== null && typeof page !== "number") || typeof snippet !== "string") return null;
    const prereqs = course.prerequisites;
    if (prereqs !== null && (!Array.isArray(prereqs) || prereqs.length > 20 || !prereqs.every((s) => typeof s === "string"))) return null;
    rows.push({
      key: String(rows.length), code: course.code, status: course.status, credits: course.credits,
      prerequisiteText: prereqs === null ? "" : prereqs.join(", ") || "None", source: { kind, page, snippet },
    });
  }
  return reviewRecord(profile, rows);
}

let memoryOnly = false;
let memoryRecord: ReviewedRecord | null = null;

export function readReviewedRecord(): ReviewedRecord | null {
  if (typeof window === "undefined") return null;
  if (memoryOnly) return memoryRecord;
  try {
    return decodeReviewed(window.sessionStorage.getItem(SESSION_KEY));
  } catch {
    return null;
  }
}

export function getDegreeOverview(): DegreeOverview | null {
  const record = readReviewedRecord();
  return record ? planDegree(record).overview : null;
}

function publishRecord(record: ReviewedRecord | null) {
  const plan = record ? planDegree(record) : null;
  const overview = plan?.overview;
  const detail = {
    major: overview?.major ?? "", remainingCredits: overview?.remainingCredits ?? null,
    terms: overview?.terms ?? 0, neededCourses: overview?.neededCourses ?? [],
    flaggedCredits: overview?.flaggedCredits ?? null,
    semesterPlan: plan?.terms.slice(0, 6).map((term, index) => ({
      label: degreeTermLabel(record!.profile.term, index),
      courses: term.courses.map(({ course }) => course.code), credits: term.credits,
    })) ?? [],
  };
  window.dispatchEvent(new CustomEvent("degreepath:record", { detail }));
}

export function publishReviewedContext() {
  if (typeof window !== "undefined") publishRecord(readReviewedRecord());
}

export function setReviewedRecord(record: ReviewedRecord | null): boolean {
  try {
    if (record) window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(record));
    else window.sessionStorage.removeItem(SESSION_KEY);
    memoryOnly = false;
    memoryRecord = null;
  } catch {
    memoryOnly = true;
    memoryRecord = record;
  }
  publishRecord(record);
  return !memoryOnly;
}
