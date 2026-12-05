import type { Meeting, SeatStatus } from "../data/types";
export interface SourceChoice {
  id: string;
  name: string;
}
export interface SearchContext {
  collegeId: string;
  collegeName: string;
  termId: string;
  termName: string;
}
export interface CunySection extends SearchContext {
  id: string;
  classNumber: string;
  courseCode: string;
  title: string;
  sectionCode: string;
  meetingText: string[];
  dateText: string[];
  meetings: Meeting[];
  rooms: string[];
  instructors: string[];
  delivery: string;
  seatStatus: SeatStatus;
  sourceUrl: string;
  checkedAt: string;
  uncertainties: string[];
}
