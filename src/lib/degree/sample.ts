import { reviewRecord, toDraft, type DegreeCourse, type DegreeStatus, type ReviewedRecord } from "./record";

/**
 * A fictional record for demonstrations. It contains no real student data and is labeled
 * as a sample everywhere it appears.
 */
const rows: [string, DegreeStatus, number | null, string[] | null, string][] = [
  ["ENG 101", "completed", 3, [], "Sample · English Composition · A-"],
  ["MAT 206", "in-progress", 4, [], "Sample · Precalculus · In progress"],
  ["CSC 103", "nonapplicable", 3, [], "Sample · Insufficient Grade: F (3) Fall 2025"],
  ["CSC 101", "completed", 3, [], "Sample · Principles of Information Systems · B+"],
  ["CSC 111", "transfer", 4, [], "Sample · Accepted transfer from Queensborough"],
  ["SPE 100", "completed", 3, [], "Sample · Fundamentals of Speech · B"],
  ["ART 105", "unresolved", 3, null, "Sample · Fallthrough Courses · Ceramics · A"],
  ["MUS 110", "unresolved", 3, null, "Sample · Fallthrough Courses · Music Theory · B+"],
  ["BUS 104", "nonapplicable", 3, null, "Sample · Not applicable to Computer Science (AS)"],
  ["ENG 201", "needed", 3, ["ENG 101"], "Sample · Still needed: Introduction to Literature"],
  ["CSC 211", "needed", 4, ["CSC 111"], "Sample · Still needed: Advanced Programming"],
  ["MAT 301", "needed", 4, ["MAT 206"], "Sample · Still needed: Analytic Geometry and Calculus I"],
  ["CSC 231", "needed", 4, ["CSC 211"], "Sample · Still needed: Discrete Structures"],
  ["MAT 302", "needed", 4, ["MAT 301"], "Sample · Still needed: Analytic Geometry and Calculus II"],
  ["CSC 331", "needed", 4, ["CSC 211", "CSC 231"], "Sample · Still needed: Data Structures"],
  ["PHY 215", "needed", 4, ["MAT 301"], "Sample · Still needed: University Physics I"],
  ["", "unresolved", null, null, "Sample · Still needed: 3 credits in Flexible Core: World Cultures"],
];

export function sampleRecord(): ReviewedRecord {
  const courses: DegreeCourse[] = rows.map(([code, status, credits, prerequisites, snippet]) => ({
    code, status, credits, prerequisites, source: { kind: "manual", page: null, snippet },
  }));
  return reviewRecord({
    college: "Borough of Manhattan Community College", collegeId: "BMC01",
    major: "Computer Science (AS) — sample", term: "Spring 2027", termId: "", load: 12,
  }, courses.map(toDraft));
}
