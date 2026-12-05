import type { DeliveryMode, Meeting } from "../data/types";
import type { SectionDetail } from "../data/provider";
import type { EquivalentResult } from "../equivalency/search";
import { meetingsConflict } from "../schedule/conflicts";

export type Candidate = Omit<EquivalentResult, "sections"> &
  SectionDetail & { collegeName: string };
export interface Preferences {
  blocked: Meeting[];
  delivery: DeliveryMode | "any";
  preferredTime: "any" | "daytime" | "evening";
}
export type EvaluatedOption = Candidate & { score: number; reasons: string[] };

export function evaluateOptions(
  candidates: Candidate[],
  preferences: Preferences,
) {
  const matches: EvaluatedOption[] = [];
  const uncertain: EvaluatedOption[] = [];
  const excluded: EvaluatedOption[] = [];
  for (const candidate of candidates) {
    const all = [candidate.section, ...candidate.linkedSections];
    const meetings = all.flatMap((s) => s.meetings);
    const failures: string[] = [];
    if (
      preferences.delivery !== "any" &&
      all.some((s) => s.delivery !== preferences.delivery)
    )
      failures.push("Does not meet your required delivery format");
    if (all.some((s) => s.seatStatus === "closed"))
      failures.push("A required section is closed");
    if (
      meetings.some((m) =>
        preferences.blocked.some((b) => meetingsConflict(m, b) === true),
      )
    )
      failures.push("A required meeting conflicts with your blocked time");
    const questions = [
      ...candidate.uncertainties,
      ...candidate.equivalency.conditions,
    ];
    if (all.some((s) => s.seatStatus === "waitlist"))
      questions.push(
        "A required section is waitlisted; a seat is not confirmed",
      );
    if (
      meetings.some((m) =>
        preferences.blocked.some((b) => meetingsConflict(m, b) === undefined),
      ) &&
      !questions.includes("Meeting times need confirmation")
    )
      questions.push("Schedule fit needs confirmation");
    const preferred =
      preferences.preferredTime !== "any" &&
      meetings.length > 0 &&
      meetings.every(
        (m) =>
          m.start !== null &&
          (preferences.preferredTime === "evening"
            ? m.start >= "17:00"
            : m.start < "17:00"),
      );
    const reasons = preferred
      ? [
          `All recorded meetings fit your ${preferences.preferredTime} preference`,
        ]
      : [
          preferences.preferredTime === "any"
            ? "No time-of-day preference applied"
            : "Does not fully match your optional time preference",
        ];
    const option = {
      ...candidate,
      score: preferred ? 1 : 0,
      reasons: failures.length
        ? failures
        : questions.length
          ? questions
          : reasons,
    };
    if (failures.length) excluded.push(option);
    else if (questions.length) uncertain.push(option);
    else matches.push(option);
  }
  const order = (a: EvaluatedOption, b: EvaluatedOption) =>
    b.score - a.score ||
    a.section.id.localeCompare(b.section.id) ||
    a.equivalency.id.localeCompare(b.equivalency.id);
  return {
    matches: matches.sort(order),
    uncertain: uncertain.sort(order),
    excluded: excluded.sort(order),
  };
}
