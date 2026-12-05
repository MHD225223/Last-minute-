import type { Course, Section } from "../data/types";
import { meetingsConflict } from "../schedule/conflicts";

export type CourseStatus = "completed" | "in-progress" | "failed";
export interface AcademicRecord {
  reviewed: boolean;
  courses: { courseId: string; status: CourseStatus }[];
}
export interface Requirement {
  id: string;
  title: string;
  courseIds: string[];
}
export interface Suggestion {
  course: Course;
  requirement: Requirement;
  conditional: boolean;
  reasons: string[];
}

/** Demo rules: completed means passing and accepted; each course satisfies one group. */
export function suggestCourses(
  courses: Course[],
  requirements: Requirement[],
  record: AcademicRecord,
  target: number,
): Suggestion[] {
  if (!record.reviewed) return [];
  const completed = new Set(
    record.courses
      .filter((c) => c.status === "completed")
      .map((c) => c.courseId),
  );
  const progressing = new Set(
    record.courses
      .filter((c) => c.status === "in-progress")
      .map((c) => c.courseId),
  );
  const used = new Set<string>();
  const suggestions: Suggestion[] = [];
  let credits = 0;
  for (const requirement of requirements) {
    const satisfiedBy = requirement.courseIds.find(
      (id) => (completed.has(id) || progressing.has(id)) && !used.has(id),
    );
    if (satisfiedBy) {
      used.add(satisfiedBy);
      continue;
    }
    const course = courses.find(
      (c) =>
        requirement.courseIds.includes(c.id) &&
        !used.has(c.id) &&
        !completed.has(c.id) &&
        !progressing.has(c.id) &&
        c.credits + credits <= target &&
        c.prerequisiteCourseIds.every(
          (id) => completed.has(id) || progressing.has(id),
        ) &&
        c.corequisiteCourseIds.every(
          (id) => completed.has(id) || progressing.has(id),
        ),
    );
    if (!course) continue;
    const conditional = [
      ...course.prerequisiteCourseIds,
      ...course.corequisiteCourseIds,
    ].some((id) => progressing.has(id));
    used.add(course.id);
    credits += course.credits;
    suggestions.push({
      course,
      requirement,
      conditional,
      reasons: [
        `Advances ${requirement.title}`,
        ...(conditional
          ? ["Conditional on passing in-progress prerequisites or corequisites"]
          : []),
      ],
    });
  }
  return suggestions;
}

export function validatePlan(selected: Section[], catalog: Section[]) {
  const questions: string[] = [];
  const expanded = selected.map((section) => {
    const linked = section.linkedSectionIds.flatMap((id) => {
      const component = catalog.find(
        (s) => s.id === id && s.termId === section.termId,
      );
      if (!component)
        questions.push(`${section.id}: linked component ${id} is missing`);
      return component ? [component] : [];
    });
    const all = [section, ...linked];
    if (all.some((s) => s.seatStatus !== "open"))
      questions.push(`${section.id}: seat availability needs confirmation`);
    if (
      all.some(
        (s) =>
          (s.meetings.length === 0 && s.delivery !== "online-async") ||
          s.meetings.some((m) => !m.start || !m.end),
      )
    )
      questions.push(`${section.id}: meeting times need confirmation`);
    return all.flatMap((s) => s.meetings);
  });
  const conflicts: string[] = [];
  for (let i = 0; i < selected.length; i++) {
    if (
      expanded[i].some((a, index) =>
        expanded[i]
          .slice(index + 1)
          .some((b) => meetingsConflict(a, b) === true),
      )
    )
      conflicts.push(`${selected[i].id} has overlapping required meetings`);
    for (let j = i + 1; j < selected.length; j++) {
      if (
        expanded[i].some((a) =>
          expanded[j].some((b) => meetingsConflict(a, b) === true),
        )
      )
        conflicts.push(`${selected[i].id} conflicts with ${selected[j].id}`);
    }
  }
  return { conflicts, questions };
}
