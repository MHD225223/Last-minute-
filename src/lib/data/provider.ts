import fixture from "../../../data/fixtures/demo/catalog.json";
import type { College, Evidence, Section } from "./types";
import { findEquivalents, type Catalog } from "../equivalency/search";

export interface Term {
  id: string;
  name: string;
  startDate: string;
}
export interface DemoCatalog extends Catalog {
  colleges: College[];
  evidence: Evidence[];
  terms: Term[];
}
export interface SectionDetail {
  section: Section;
  linkedSections: Section[];
  uncertainties: string[];
}
export interface CourseProvider {
  catalog: DemoCatalog;
  searchCourses(collegeId: string, query: string): Catalog["courses"];
  findEquivalents(
    courseId: string,
    termId: string,
  ): ReturnType<typeof findEquivalents>;
  getSection(id: string): SectionDetail | undefined;
}

const catalog: DemoCatalog = fixture as DemoCatalog;
export const demoProvider: CourseProvider = {
  catalog,
  searchCourses(collegeId, query) {
    const needle = query.trim().toLowerCase();
    return catalog.courses
      .filter(
        (c) =>
          c.collegeId === collegeId &&
          `${c.code} ${c.title}`.toLowerCase().includes(needle),
      )
      .sort((a, b) => a.code.localeCompare(b.code));
  },
  findEquivalents(courseId, termId) {
    const term = catalog.terms.find((t) => t.id === termId);
    return term
      ? findEquivalents(catalog, courseId, termId, term.startDate)
      : [];
  },
  getSection(id) {
    const section = catalog.sections.find((s) => s.id === id);
    if (!section) return;
    const linkedSections = section.linkedSectionIds.flatMap((linkId) =>
      catalog.sections.filter(
        (s) => s.id === linkId && s.termId === section.termId,
      ),
    );
    const all = [section, ...linkedSections];
    const uncertainties: string[] = [];
    if (linkedSections.length !== section.linkedSectionIds.length)
      uncertainties.push("Linked component needs confirmation");
    if (
      all.some(
        (s) =>
          (s.delivery !== "online-async" && s.meetings.length === 0) ||
          s.meetings.some((m) => !m.start || !m.end),
      )
    )
      uncertainties.push("Meeting times need confirmation");
    if (all.some((s) => s.seatStatus === "unknown"))
      uncertainties.push("Seat availability is unknown");
    return { section, linkedSections, uncertainties };
  },
};
