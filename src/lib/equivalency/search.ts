import type { Course, Equivalency, Section } from "@/lib/data/types";

export interface Catalog {
  courses: Course[];
  equivalencies: Equivalency[];
  sections: Section[];
}

export interface EquivalentResult {
  equivalency: Equivalency;
  hostCourse: Course;
  homeCourse: Course;
  /** Sections offered in the requested term. Empty means "mapping exists, no section known". */
  sections: Section[];
}

function isEffective(eq: Equivalency, onDate: string): boolean {
  return (
    eq.effectiveFrom <= onDate &&
    (eq.effectiveTo === null || onDate <= eq.effectiveTo)
  );
}

/**
 * Finds host courses that return to the given home course.
 * Only explicit, directional, in-effect equivalency records count.
 * Title or description similarity is never used.
 */
export function findEquivalents(
  catalog: Catalog,
  homeCourseId: string,
  termId: string,
  onDate: string,
): EquivalentResult[] {
  const byId = new Map(catalog.courses.map((c) => [c.id, c]));
  const results: EquivalentResult[] = [];
  const linkedIds = new Set(
    catalog.sections
      .filter((s) => s.termId === termId)
      .flatMap((s) => s.linkedSectionIds),
  );

  for (const eq of catalog.equivalencies) {
    if (eq.homeCourseId !== homeCourseId) continue; // direction: host -> home only
    if (!isEffective(eq, onDate)) continue;
    const hostCourse = byId.get(eq.hostCourseId);
    const homeCourse = byId.get(eq.homeCourseId);
    if (!hostCourse || !homeCourse) continue;
    const sections = catalog.sections.filter(
      (s) =>
        s.courseId === hostCourse.id &&
        s.termId === termId &&
        !linkedIds.has(s.id),
    );
    results.push({ equivalency: eq, hostCourse, homeCourse, sections });
  }

  // Deterministic order: host college, then course code, then equivalency id.
  return results.sort(
    (a, b) =>
      a.hostCourse.collegeId.localeCompare(b.hostCourse.collegeId) ||
      a.hostCourse.code.localeCompare(b.hostCourse.code) ||
      a.equivalency.id.localeCompare(b.equivalency.id),
  );
}
