import { describe, expect, it } from "vitest";
import catalogJson from "../../../data/fixtures/demo/catalog.json";
import { findEquivalents, type Catalog } from "./search";
import type { Course, Equivalency, Section } from "@/lib/data/types";

const catalog = catalogJson as unknown as Catalog;
const TERM = "2027-spring";
const DATE = "2027-01-01";

describe("findEquivalents", () => {
  it("does not treat similarly named courses without a mapping as equivalent (check 1)", () => {
    // Host B has "College Algebra" but no equivalency record.
    const result = findEquivalents(catalog, "c-home-math101", TERM, DATE);
    expect(result.map((r) => r.hostCourse.id)).toEqual([
      "c-a-math110",
      "c-a-math120",
    ]);
  });

  it("does not apply a host-to-home mapping in reverse (check 2)", () => {
    const result = findEquivalents(catalog, "c-a-math110", TERM, DATE);
    expect(result).toEqual([]);
  });

  it("reports a mapping with no offered section as empty sections (check 3)", () => {
    const noSections: Catalog = { ...catalog, sections: [] };
    const result = findEquivalents(noSections, "c-home-math101", TERM, DATE);
    expect(result).toHaveLength(2);
    expect(result[0].sections).toEqual([]);
  });

  it("returns only sections for the selected term", () => {
    const other: Section = {
      ...(catalog.sections[0] as Section),
      id: "s-other",
      termId: "2027-fall",
    };
    const withOther: Catalog = {
      ...catalog,
      sections: [...catalog.sections, other],
    };
    const result = findEquivalents(withOther, "c-home-math101", TERM, DATE);
    expect(result[0].sections.map((s) => s.id)).toEqual([
      "s-a110-01",
      "s-a110-evening",
      "s-a110-tba",
    ]);
  });

  it("ignores mappings outside their effective dates", () => {
    const expired: Equivalency = {
      ...(catalog.equivalencies[0] as Equivalency),
      effectiveTo: "2026-12-31",
    };
    const c: Catalog = { ...catalog, equivalencies: [expired] };
    expect(findEquivalents(c, "c-home-math101", TERM, DATE)).toEqual([]);
  });

  it("returns the same order for the same input", () => {
    const extraCourse: Course = {
      ...(catalog.courses[1] as Course),
      id: "c-a-math111",
      code: "MAT 111",
    };
    const extraEq: Equivalency = {
      ...(catalog.equivalencies[0] as Equivalency),
      id: "eq-a111",
      hostCourseId: "c-a-math111",
    };
    const c: Catalog = {
      ...catalog,
      courses: [...catalog.courses, extraCourse],
      equivalencies: [extraEq, ...catalog.equivalencies],
    };
    const first = findEquivalents(c, "c-home-math101", TERM, DATE).map(
      (r) => r.equivalency.id,
    );
    const second = findEquivalents(c, "c-home-math101", TERM, DATE).map(
      (r) => r.equivalency.id,
    );
    expect(first).toEqual(second);
    // Same college, so ordered by course code: MAT 110 before MAT 111.
    expect(first).toEqual(["eq-a110-to-h101", "eq-a111", "eq-a120-to-h101"]);
  });
});
