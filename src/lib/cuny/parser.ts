import { load, type CheerioAPI } from "cheerio";
import type { CunySection, SearchContext, SourceChoice } from "./types";
import type { Meeting } from "../data/types";
export const SOURCE = "https://globalsearch.cuny.edu/CFGlobalSearchTool/";
const tidy = (text: string) => text.replace(/\s+/g, " ").trim();

function options($: CheerioAPI, name: string): SourceChoice[] {
  return $(`select[name="${name}"] option`)
    .toArray()
    .flatMap((option) => {
      const id = $(option).attr("value")?.trim();
      return id ? [{ id, name: tidy($(option).text()) }] : [];
    });
}
export function parseDirectory(html: string) {
  const $ = load(html);
  const colleges = $('input[name="inst_selection"]')
    .toArray()
    .flatMap((input) => {
      const id = $(input).attr("value");
      const name = id ? tidy($(`label[for="${id}"]`).text()) : "";
      return id && name ? [{ id, name }] : [];
    });
  const terms = options($, "term_value");
  if (!colleges.length || !terms.length)
    throw new Error("CUNY's search directory could not be read.");
  return { colleges, terms };
}
export function parseSubjects(html: string) {
  const subjects = options(load(html), "subject_name");
  if (!subjects.length)
    throw new Error(
      "No subject directory is available for that college and term.",
    );
  return subjects;
}

function time(value: string) {
  const match = value.match(/^(\d{1,2}):(\d{2})(AM|PM)$/i);
  if (!match || +match[1] < 1 || +match[1] > 12 || +match[2] > 59) return null;
  return `${String((+match[1] % 12) + (match[3].toUpperCase() === "PM" ? 12 : 0)).padStart(2, "0")}:${match[2]}`;
}
function isoDate(value: string) {
  const match = value.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!match) return;
  const iso = `${match[3]}-${match[1]}-${match[2]}`;
  const date = new Date(`${iso}T00:00:00Z`);
  return Number.isFinite(date.getTime()) &&
    date.toISOString().slice(0, 10) === iso
    ? iso
    : undefined;
}
function parseMeetings(times: string[], dates: string[], sectionCode: string) {
  const meetings: Meeting[] = [];
  let incomplete = times.length === 0 || times.length !== dates.length;
  for (let i = 0; i < times.length; i++) {
    const match = times[i].match(
      /^((?:Mo|Tu|We|Th|Fr|Sa|Su)+)\s+(\d{1,2}:\d{2}[AP]M)\s*-\s*(\d{1,2}:\d{2}[AP]M)$/i,
    );
    const range = dates[i]?.match(
      /^(\d{2}\/\d{2}\/\d{4})\s*-\s*(\d{2}\/\d{2}\/\d{4})$/,
    );
    const startDate = range && isoDate(range[1]);
    const endDate = range && isoDate(range[2]);
    if (!match || !startDate || !endDate || startDate > endDate) {
      incomplete = true;
      continue;
    }
    const start = time(match[2]);
    const end = time(match[3]);
    if (!start || !end || start >= end) {
      incomplete = true;
      continue;
    }
    for (const day of match[1].match(/Mo|Tu|We|Th|Fr|Sa|Su/gi) ?? []) {
      const weekday = ["su", "mo", "tu", "we", "th", "fr", "sa"].indexOf(
        day.toLowerCase(),
      );
      meetings.push({
        weekday,
        start,
        end,
        startDate,
        endDate,
        kind: /LAB/i.test(sectionCode) ? "lab" : "lecture",
      });
    }
  }
  // Co-taught source rows can repeat an identical attendance obligation per instructor.
  const uniqueMeetings = [
    ...new Map(
      meetings.map((meeting) => [JSON.stringify(meeting), meeting]),
    ).values(),
  ];
  return { meetings: uniqueMeetings, incomplete };
}

/** Parse the published HTML form results, not an assumed public API. */
export function parseSections(
  html: string,
  context: SearchContext,
  checkedAt: string,
): CunySection[] {
  const $ = load(html);
  const noResults = /no results that match/i.test($(".display-error").text());
  if (noResults) return [];
  if (!$("table.classinfo").length)
    throw new Error(
      "CUNY did not return a readable class result. Try the official search directly.",
    );
  const sections: CunySection[] = [];
  $("table.classinfo").each((_, table) => {
    const containerId = $(table).closest('div[id^="contentDivImg"]').attr("id");
    const index = containerId?.replace("contentDivImg", "");
    const heading = tidy($(`#imageDivLink${index}`).parent().text());
    const match = heading.match(/^(.+?)\s+-\s+(.+)$/);
    if (!match) throw new Error("The source course heading format changed.");
    $(table)
      .find("tbody tr")
      .each((_, row) => {
        const cell = (label: string) =>
          $(row).find(`td[data-label="${label}"]`);
        const lines = (label: string) => {
          const copy = cell(label).clone();
          copy.find("br").replaceWith("\n");
          return copy.text().split("\n").map(tidy).filter(Boolean);
        };
        const classNumber = tidy(cell("Class").text());
        const sectionCode = tidy(cell("Section").text());
        if (!/^\d+$/.test(classNumber) || !sectionCode)
          throw new Error("The source section identifiers could not be read.");
        const meetingText = lines("DaysAndTimes");
        const dateText = lines("Meeting Dates");
        const { meetings, incomplete } = parseMeetings(
          meetingText,
          dateText,
          sectionCode,
        );
        const statusImage = cell("Status").find("img");
        // The source sometimes labels a closed image alt="Open". Prefer its title and filename.
        const status =
          `${statusImage.attr("title") ?? ""} ${statusImage.attr("src") ?? ""}`.toLowerCase();
        const seatStatus = /closed/.test(status)
          ? "closed"
          : /wait/.test(status)
            ? "waitlist"
            : /open/.test(status)
              ? "open"
              : "unknown";
        const href = cell("Class").find("a").attr("href");
        const sourceUrl = href ? new URL(href, SOURCE) : undefined;
        if (
          !sourceUrl ||
          sourceUrl.origin !== new URL(SOURCE).origin ||
          sourceUrl.pathname !== "/CFGlobalSearchTool/CFSearchToolController"
        )
          throw new Error("Unexpected section source link.");
        sections.push({
          ...context,
          id: `${context.collegeId}-${context.termId}-${classNumber}`,
          classNumber,
          courseCode: match[1],
          title: tidy(cell("Course Topic").text()) || match[2],
          sectionCode,
          meetingText,
          dateText,
          meetings,
          rooms: lines("Room"),
          instructors: lines("Instructor"),
          delivery: tidy(cell("Instruction Mode").text()) || "Unknown",
          seatStatus,
          sourceUrl: sourceUrl.href,
          checkedAt,
          uncertainties: [
            ...(incomplete
              ? ["Some meeting times or dates need confirmation"]
              : []),
            ...(seatStatus === "unknown"
              ? ["Seat availability is unknown"]
              : []),
            "Linked enrollment requirements, prerequisites, degree applicability, and equivalency are not verified",
          ],
        });
      });
  });
  return sections;
}
