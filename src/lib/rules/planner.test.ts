import { describe, expect, it } from "vitest";
import {
  suggestCourses,
  validatePlan,
  type AcademicRecord,
  type Requirement,
} from "./planner";
import type { Course, Section } from "../data/types";

const courses: Course[] = [
  {
    id: "algebra",
    collegeId: "home",
    code: "MATH 101",
    title: "Algebra",
    credits: 3,
    prerequisiteCourseIds: [],
    corequisiteCourseIds: [],
    origin: "demo",
  },
  {
    id: "calculus",
    collegeId: "home",
    code: "MATH 201",
    title: "Calculus",
    credits: 4,
    prerequisiteCourseIds: ["algebra"],
    corequisiteCourseIds: [],
    origin: "demo",
  },
];
const requirements: Requirement[] = [
  { id: "math", title: "Math foundation", courseIds: ["algebra"] },
  { id: "calc", title: "Calculus", courseIds: ["calculus"] },
];
describe("reviewed academic planning", () => {
  it("avoids satisfied requirements and marks in-progress prerequisites conditional", () => {
    const record: AcademicRecord = {
      reviewed: true,
      courses: [{ courseId: "algebra", status: "in-progress" }],
    };
    const suggestions = suggestCourses(courses, requirements, record, 7);
    expect(suggestions.map((s) => s.course.id)).toEqual(["calculus"]);
    expect(suggestions[0].conditional).toBe(true);
  });
  it("blocks missing prerequisites and requires review", () => {
    expect(
      suggestCourses(
        courses,
        requirements,
        { reviewed: false, courses: [] },
        7,
      ),
    ).toEqual([]);
    expect(
      suggestCourses(
        courses,
        requirements,
        { reviewed: true, courses: [] },
        7,
      ).map((s) => s.course.id),
    ).toEqual(["algebra"]);
  });
  it("does not count a course twice when two requirements allow it", () => {
    const result = suggestCourses(
      courses,
      [
        ...requirements,
        { id: "extra", title: "Extra", courseIds: ["algebra"] },
      ],
      { reviewed: true, courses: [] },
      7,
    );
    expect(result.reduce((sum, s) => sum + s.course.credits, 0)).toBe(3);
  });
  it("honors a credit target without assuming eligibility for a failed prerequisite", () => {
    const record: AcademicRecord = {
      reviewed: true,
      courses: [{ courseId: "algebra", status: "failed" }],
    };
    expect(suggestCourses(courses, requirements, record, 2)).toEqual([]);
    expect(
      suggestCourses(courses, requirements, record, 7).map((s) => s.course.id),
    ).toEqual(["algebra"]);
  });
  it("rechecks every selected section and linked lab", () => {
    const section: Section = {
      id: "one",
      courseId: "algebra",
      termId: "spring",
      sectionCode: "01",
      delivery: "in-person",
      meetings: [
        {
          weekday: 1,
          start: "10:00",
          end: "11:00",
          startDate: "2027-01-25",
          endDate: "2027-05-10",
          kind: "lecture",
        },
      ],
      linkedSectionIds: ["lab"],
      seatStatus: "open",
      checkedAt: "2026-12-04",
      origin: "demo",
    };
    const lab = {
      ...section,
      id: "lab",
      linkedSectionIds: [],
      meetings: [{ ...section.meetings[0], weekday: 2 }],
    };
    const other = {
      ...section,
      id: "two",
      linkedSectionIds: [],
      meetings: [{ ...lab.meetings[0], start: "10:30", end: "11:30" }],
    };
    expect(
      validatePlan([section, other], [section, lab, other]).conflicts,
    ).toEqual(["one conflicts with two"]);
    expect(validatePlan([section], [section]).questions).toContain(
      "one: linked component lab is missing",
    );
    expect(
      validatePlan([section], [section, { ...lab, meetings: section.meetings }])
        .conflicts,
    ).toContain("one has overlapping required meetings");
  });
});
