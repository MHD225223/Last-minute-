import type { CunySection } from "../cuny/types";
import { meetingsConflict } from "../schedule/conflicts";
import type { Format, Preferences } from "./location";
import { weeklyConflict, type WorkBlock } from "./plan";
import { CLASS_SOURCE, homeAward, type FinderRow, type Mapping, type RouteEstimate } from "./types";

export function deliveryFormat(delivery: string): Format | null {
  const mode = delivery.toLowerCase().replace(/[-–]/g, " ");
  if (/\b(hybrid|blended)\b/.test(mode)) return "hybrid";
  if (/\bhy\s?flex\b/.test(mode)) return null;
  if (/\bonline\b/.test(mode) && /\bin person\b/.test(mode)) return null;
  if (/\b(online|distance learning)\b/.test(mode)) return "online";
  if (/\bin person\b|\bface to face\b/.test(mode)) return "in-person";
  return null;
}

export function mappingQuestion(mapping: Mapping) {
  if (mapping.host.courseCodes.length > 1)
    return `This section is one part of the required host combination: ${mapping.host.courseCodes.join(" + ")}.`;
  if (mapping.home.flatMap((item) => item.courseCodes).length > 1)
    return `The published home award combines ${homeAward(mapping)}. Confirm how it applies to your plan.`;
  return "";
}

function hasConditions(mapping: Mapping) {
  const details = [...mapping.host.details, ...mapping.home.flatMap((home) => home.details)];
  return details.some((detail) =>
    /^(?:minimum|condition|(?:pre|co)-?requisite|requisites)/i.test(detail) && !/:\s*(?:none|n\/a)\.?$/i.test(detail));
}

function primaryMapping(mappings: Mapping[]) {
  const direct = mappings.filter((mapping) => !mappingQuestion(mapping));
  return direct.find((mapping) => !hasConditions(mapping)) ?? direct[0] ?? mappings[0];
}

function incompleteTimes(section: CunySection) {
  return !section.meetings.length || section.meetings.some((item) => !item.start || !item.end)
    || section.uncertainties.some((text) => /meeting times or dates/i.test(text));
}

export interface Constraints {
  saved: CunySection[];
  unresolvedPlan: boolean;
  blocks: WorkBlock[];
}

export interface RankedRow extends FinderRow {
  reasons: string[];
  why: string;
}

function explainOption(row: FinderRow, mapping: Mapping, preferences: Preferences) {
  const { section, route } = row;
  const award = homeAward(mapping);
  if (mapping.host.courseCodes.length > 1)
    return `Transfer Explorer includes ${section.courseCode} in the required combination of ${mapping.host.courseCodes.join(" + ")} for ${award} credit.`;
  if (mapping.home.flatMap((card) => card.courseCodes).length > 1)
    return `Transfer Explorer lists ${section.courseCode} for the combined home award of ${award}.`;
  const rule = `Transfer Explorer lists ${section.courseCode} for ${award} credit`;
  if (route && preferences.priority === "commute")
    return `${rule}, and your selected trip to this college takes an estimated ${route.minutes} minutes.`;
  if (route && preferences.priority === "walking" && route.walkingMeters !== null)
    return `${rule}, and your selected trip includes ${route.walkingMeters} m of walking.`;
  if (route && preferences.priority === "transfers" && route.transfers !== null)
    return `${rule}, and your selected trip includes ${route.transfers} transfer${route.transfers === 1 ? "" : "s"}.`;
  if (preferences.evening && !incompleteTimes(section) && section.meetings.every((m) => m.start! >= "17:00"))
    return `${rule}, and every listed meeting starts at 5 p.m. or later.`;
  if (preferences.format && deliveryFormat(section.delivery) === preferences.format)
    return `${rule}, and Global Search lists the section’s format as ${section.delivery}.`;
  if (section.seatStatus === "open")
    return `${rule}, and Global Search showed this section as open at the last check.`;
  return rule + ".";
}

function assess(row: FinderRow, preferences: Preferences, constraints: Constraints) {
  const { section } = row;
  const meetings = section.meetings;
  const saved = constraints.saved.filter((s) => s.termId === section.termId && s.id !== section.id);
  if (meetings.some((m) => saved.some((s) => s.meetings.some((other) => meetingsConflict(m, other) === true))))
    return { excluded: "Overlaps a saved section" };
  const weekly = weeklyConflict(section, constraints.blocks);
  if (weekly) return { excluded: weekly };
  if (meetings.some((m, i) => meetings.slice(i + 1).some((other) => meetingsConflict(m, other) === true)))
    return { excluded: "Overlapping meetings within the section" };
  if (section.seatStatus === "closed") return { excluded: "Closed sections" };
  if (preferences.evening && meetings.some((m) => m.start && m.start < "17:00"))
    return { excluded: "Starts before 5 p.m." };
  const mode = deliveryFormat(section.delivery);
  if (preferences.format && mode && mode !== preferences.format) return { excluded: "Different instruction format" };

  const reasons: string[] = [];
  const mapping = primaryMapping(row.mappings);
  const question = mappingQuestion(mapping);
  if (question) reasons.push(question);
  if (hasConditions(mapping)) reasons.push("Review the published requisites or conditions in the transfer rule.");
  if (incompleteTimes(section)) reasons.push("Meeting times or dates need confirmation.");
  if (!mode) reasons.push("Instruction format needs confirmation.");
  if (section.seatStatus === "waitlist") reasons.push("Waitlisted. An open seat is unconfirmed.");
  if (section.seatStatus === "unknown") reasons.push("Seat status is unpublished.");
  if (constraints.unresolvedPlan || saved.some(incompleteTimes)) reasons.push("Part of your saved schedule could not be checked.");
  if (preferences.stepFree) reasons.push("Step-free travel and access to every required classroom need confirmation.");
  return { reasons, why: explainOption(row, mapping, preferences) };
}

function priorityValue(route: RouteEstimate | null, priority: Preferences["priority"]) {
  if (!route || priority === "college") return null;
  return priority === "walking" ? route.walkingMeters : priority === "transfers" ? route.transfers : route.minutes;
}

export function rankSections(rows: FinderRow[], preferences: Preferences, constraints: Constraints) {
  const matches: RankedRow[] = [];
  const uncertain: RankedRow[] = [];
  const excluded = new Map<string, number>();
  for (const row of rows) {
    const assessment = assess(row, preferences, constraints);
    if (assessment.excluded) {
      excluded.set(assessment.excluded, (excluded.get(assessment.excluded) ?? 0) + 1);
    } else if (assessment.reasons) {
      (assessment.reasons.length ? uncertain : matches).push({ ...row, reasons: assessment.reasons, why: assessment.why });
    }
  }
  const seatOrder = { open: 0, waitlist: 1, unknown: 2, closed: 3 };
  function order(a: FinderRow, b: FinderRow) {
    const seats = seatOrder[a.section.seatStatus] - seatOrder[b.section.seatStatus];
    if (seats) return seats;
    const first = priorityValue(a.route, preferences.priority);
    const second = priorityValue(b.route, preferences.priority);
    if (first !== second) {
      if (first === null) return 1;
      if (second === null) return -1;
      return first - second;
    }
    return a.section.collegeName.localeCompare(b.section.collegeName)
      || a.section.courseCode.localeCompare(b.section.courseCode, "en", { numeric: true })
      || a.section.id.localeCompare(b.section.id);
  }
  return { matches: matches.sort(order), uncertain: uncertain.sort(order), excluded };
}

export function finderContext(course: string, rows: RankedRow[]) {
  return {
    course,
    results: rows.slice(0, 8).map(({ section, mappings }) => {
      const mapping = primaryMapping(mappings);
      const code = mappingQuestion(mapping)
        ? `${section.courseCode} (${mapping.host.courseCodes.join(" + ")} → ${homeAward(mapping)})` : section.courseCode;
      const times = section.meetingText.map((time, i) => [time, section.dateText[i]].filter(Boolean).join(", "));
      return {
        code, college: section.collegeName, format: section.delivery, seats: section.seatStatus,
        meetings: [`Class ${section.classNumber}`, ...new Set(times.length ? times : ["Meeting times unpublished"])].join(" · "),
        // Global Search detail URLs depend on the server's CUNY session. The public form works in the student's browser.
        source: CLASS_SOURCE,
      };
    }),
  };
}
