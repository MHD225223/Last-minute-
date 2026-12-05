import { type DegreeCourse, type ReviewedRecord } from "./record";

export interface PlannedCourse {
  course: DegreeCourse;
  conditions: string[];
}

export interface DegreeTerm {
  courses: PlannedCourse[];
  credits: number;
}

export interface DegreeOverview {
  major: string;
  remainingCredits: number | null;
  terms: number;
  neededCourses: string[];
  flaggedCredits: number | null;
  collegeId?: string;
}

/** Index zero is the student's starting term. After that, propose regular spring and fall terms. */
export function degreeTermLabel(start: string, index: number): string {
  const seasons = start.match(/\b(?:spring|fall|autumn|summer|winter)\b/gi);
  const years = start.match(/\b(?:19|20|21)\d{2}\b/g);
  if (seasons?.length !== 1 || years?.length !== 1)
    return index === 0 && start.trim() ? start.trim() : "Term " + (index + 1);
  const year = Number(years[0]);
  const season = seasons[0].toLowerCase();
  if (index === 0 && (season === "summer" || season === "winter"))
    return season[0].toUpperCase() + season.slice(1) + " " + year;
  const slot = index + (season === "fall" || season === "autumn" ? 1 : season === "winter" ? -1 : 0);
  return (slot % 2 === 0 ? "Spring " : "Fall ") + (year + Math.floor(slot / 2));
}

function sumCredits(rows: DegreeCourse[]): number | null {
  if (rows.some((row) => row.credits === null)) return null;
  return rows.reduce((sum, row) => sum + Math.round(row.credits! * 100), 0) / 100;
}

function findCycles(needed: Map<string, DegreeCourse>) {
  const done = new Set<string>();
  const visiting = new Set<string>();
  const path: string[] = [];
  const cycles = new Set<string>();
  function visit(code: string) {
    if (visiting.has(code)) {
      for (const member of path.slice(path.indexOf(code))) cycles.add(member);
      return;
    }
    const row = needed.get(code);
    if (!row || done.has(code)) return;
    visiting.add(code);
    path.push(code);
    row.prerequisites?.forEach(visit);
    path.pop();
    visiting.delete(code);
    done.add(code);
  }
  needed.forEach((_, code) => visit(code));
  return cycles;
}

export function planDegree(record: ReviewedRecord) {
  const rowsByCode = new Map<string, DegreeCourse[]>();
  const needed = new Map<string, DegreeCourse>();
  for (const row of record.courses) {
    if (!row.code) continue;
    const rows = rowsByCode.get(row.code) ?? [];
    rows.push(row);
    rowsByCode.set(row.code, rows);
    if (row.status === "needed") needed.set(row.code, row);
  }
  const cycles = findCycles(needed);
  const available = new Map<string, string[]>();
  for (const [code, rows] of rowsByCode) {
    if (rows.length !== 1) continue;
    const status = rows[0].status;
    if (status === "completed" || status === "transfer") available.set(code, []);
    if (status === "in-progress") available.set(code, ["Pass " + code + ", currently in progress."]);
  }
  const limit = record.profile.load;
  const problems = new Map<string, string[]>();
  for (const [code, course] of needed) {
    const reasons: string[] = [];
    if (rowsByCode.get(code)!.length > 1) reasons.push("Reconcile repeated entries for " + code + ".");
    if (course.credits === null) reasons.push("Confirm the credit value.");
    else if (limit !== null && course.credits > limit) reasons.push("This course exceeds your selected term load.");
    if (cycles.has(code)) reasons.push("Resolve the prerequisite cycle in the reviewed record.");
    for (const prereq of course.prerequisites ?? []) {
      const evidence = rowsByCode.get(prereq);
      if (!evidence) reasons.push("Add or verify the missing prerequisite " + prereq + ".");
      else if (evidence.length !== 1) reasons.push("Reconcile repeated entries for prerequisite " + prereq + ".");
      else if (!available.has(prereq) && !needed.has(prereq))
        reasons.push("Confirm whether " + prereq + " satisfies the prerequisite.");
    }
    if (reasons.length) problems.set(code, reasons);
  }

  const pending = new Map(needed);
  const terms: DegreeTerm[] = [];
  while (pending.size) {
    const courses: PlannedCourse[] = [];
    let hundredths = 0;
    for (const [code, course] of pending) {
      if (problems.has(code) || course.credits === null) continue;
      const cost = Math.round(course.credits * 100);
      if (limit !== null && hundredths + cost > Math.round(limit * 100)) continue;
      const prereqs = course.prerequisites ?? [];
      if (!prereqs.every((p) => available.has(p))) continue;
      const conditions = new Set(prereqs.flatMap((p) => available.get(p)!));
      if (course.prerequisites === null) conditions.add("Check the prerequisites for " + code + ".");
      courses.push({ course, conditions: [...conditions] });
      hundredths += cost;
    }
    if (!courses.length) break;
    // A course first taken this term can unlock another course only in a later term.
    for (const { course, conditions } of courses) {
      pending.delete(course.code);
      available.set(course.code, conditions);
    }
    terms.push({ courses, credits: hundredths / 100 });
  }
  const held = [...pending.values()].map((course) => ({
    course,
    reasons: problems.get(course.code) ?? (course.prerequisites ?? [])
      .filter((code) => !available.has(code)).map((code) => "Resolve " + code + " before scheduling this course."),
  }));
  const flagged = record.courses.filter((row) => row.status === "unresolved" || row.status === "nonapplicable");
  const ambiguousNeeded = [...needed.keys()].some((code) => rowsByCode.get(code)!.length > 1);
  const repeatedFlag = flagged.some((row) => row.code && rowsByCode.get(row.code)!.length > 1);
  const overview: DegreeOverview = {
    major: record.profile.major,
    remainingCredits: needed.size && !ambiguousNeeded && !flagged.some((row) => row.status === "unresolved")
      ? sumCredits([...needed.values()]) : null,
    terms: terms.length, neededCourses: [...needed.keys()],
    flaggedCredits: repeatedFlag ? null : sumCredits(flagged),
    ...(record.profile.collegeId ? { collegeId: record.profile.collegeId } : {}),
  };
  return { terms, held, overview };
}

export type DegreePlan = ReturnType<typeof planDegree>;
