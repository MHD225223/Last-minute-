import { describe, expect, it } from "vitest";
import type { Meeting } from "../data/types";
import { meetingsConflict } from "./conflicts";

const meeting: Meeting = {
  weekday: 1,
  start: "10:00",
  end: "11:00",
  startDate: "2027-01-25",
  endDate: "2027-05-10",
  kind: "lecture",
};
describe("date-aware weekly meetings", () => {
  it("detects an overlapping occurrence but allows adjacent times", () => {
    expect(meetingsConflict(meeting, { ...meeting, start: "10:30" })).toBe(
      true,
    );
    expect(
      meetingsConflict(meeting, { ...meeting, start: "11:00", end: "12:00" }),
    ).toBe(false);
  });
  it("allows different weekdays and nonoverlapping sessions", () => {
    expect(meetingsConflict(meeting, { ...meeting, weekday: 2 })).toBe(false);
    expect(
      meetingsConflict(meeting, {
        ...meeting,
        startDate: "2027-06-01",
        endDate: "2027-07-01",
      }),
    ).toBe(false);
  });
  it("requires an actual shared weekday within the overlapping date range", () => {
    expect(
      meetingsConflict(
        { ...meeting, endDate: "2027-01-26" },
        { ...meeting, startDate: "2027-01-26" },
      ),
    ).toBe(false);
    expect(
      meetingsConflict(meeting, { ...meeting, startDate: "2027-05-10" }),
    ).toBe(true);
  });
  it("returns unknown for incomplete times", () => {
    expect(
      meetingsConflict(meeting, { ...meeting, start: null }),
    ).toBeUndefined();
  });
});
