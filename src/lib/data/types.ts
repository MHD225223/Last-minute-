// Core records from docs/PathPilot-Build-Plan.md section 4.
// Descriptive course info (Course) is kept separate from term-specific Section.

export type DataOrigin = "demo" | "official" | "student-reported";

export interface Evidence {
  id: string;
  origin: DataOrigin;
  /** Source URL or audit reference. */
  source: string;
  /** The exact fact this evidence supports. */
  fact: string;
  /** ISO 8601 timestamp of when the source was checked. */
  checkedAt: string;
}

export interface College {
  id: string;
  name: string;
  origin: DataOrigin;
}

export interface Course {
  id: string;
  collegeId: string;
  code: string;
  title: string;
  credits: number;
  prerequisiteCourseIds: string[];
  corequisiteCourseIds: string[];
  origin: DataOrigin;
}

/**
 * Directional: hostCourseId at a host college is recognized as homeCourseId
 * at the home college. It must never be applied in reverse.
 */
export interface Equivalency {
  id: string;
  hostCourseId: string;
  homeCourseId: string;
  conditions: string[];
  /** ISO dates (YYYY-MM-DD), inclusive. */
  effectiveFrom: string;
  effectiveTo: string | null;
  evidenceId: string;
  origin: DataOrigin;
}

export type DeliveryMode =
  | "in-person"
  | "hybrid"
  | "online-scheduled"
  | "online-async";

export interface Meeting {
  /** 0 = Sunday ... 6 = Saturday */
  weekday: number;
  /** "HH:mm" in America/New_York, or null when unknown. */
  start: string | null;
  end: string | null;
  /** ISO dates (YYYY-MM-DD), inclusive. */
  startDate: string;
  endDate: string;
  kind: "lecture" | "lab" | "campus-visit";
}

export type SeatStatus = "open" | "waitlist" | "closed" | "unknown";

export interface Section {
  id: string;
  courseId: string;
  termId: string;
  sectionCode: string;
  delivery: DeliveryMode;
  meetings: Meeting[];
  /** Section ids of required linked components (for example a lab). */
  linkedSectionIds: string[];
  seatStatus: SeatStatus;
  checkedAt: string;
  origin: DataOrigin;
}
