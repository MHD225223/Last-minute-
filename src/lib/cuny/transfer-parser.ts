import { load } from "cheerio";
export interface TransferCourse {
  collegeId: string;
  collegeName: string;
  subjectIds: string[];
  courseCodes: string[];
  details: string[];
}
export interface IncomingRule {
  home: TransferCourse[];
  hosts: TransferCourse[];
}

/** Only the source's receiving-course page establishes this host -> home direction. */
export function parseIncomingRules(
  html: string,
  homeCollegeId: string,
): IncomingRule[] {
  const $ = load(html);
  const tidy = (value: string) => value.replace(/\s+/g, " ").trim();
  if (!$("#nav-rules").length)
    throw new Error("The incoming equivalency page could not be read.");
  const groups: IncomingRule[] = [];
  $("#nav-rules > .tab-pane").each((_, pane) => {
    const rule: IncomingRule = { home: [], hosts: [] };
    let mode: "home" | "hosts" | undefined;
    let unreadableHost = false;
    $(pane)
      .children()
      .each((_, child) => {
        if ($(child).is("h2")) {
          const heading = tidy($(child).text());
          if (/credit that will be given upon transfer/i.test(heading))
            mode = "home";
          else if (/if this course is taken/i.test(heading)) mode = "hosts";
        }
        if (!$(child).hasClass("card")) return;
        if (!mode)
          throw new Error("The transfer direction could not be established.");
        const metadata = $(child).find(".card-block [data-institution]");
        const collegeId = metadata.first().attr("data-institution") ?? "";
        const collegeName =
          metadata.first().attr("data-institutionname") ??
          tidy($(child).find(".card-header span.g-color-orange").last().text());
        const courseCodes = $(child)
          .find(".card-header strong")
          .toArray()
          // Some colleges write the subject with a trailing dot, e.g. "ENGL. 1012".
          .map((el) => tidy($(el).text()).replace(/^([A-Z][A-Z0-9&]*)\.(?=\s)/, "$1"))
          .filter((code) => /^[A-Z][A-Z0-9&]*\s+\S+/.test(code));
        const incomplete = !collegeId || !collegeName || !courseCodes.length;
        // Drop the whole rule (never part of a course combination) so the other rules still appear.
        if (mode === "hosts" && incomplete) { unreadableHost = true; return; }
        if (incomplete || (mode === "home" && collegeId !== homeCollegeId))
          throw new Error(
            "A source equivalency record is incomplete or points to another home college.",
          );
        const details = $(child)
          .find(".card-block div.small")
          .toArray()
          .map((el) => tidy($(el).text()))
          .filter((text) =>
            /^(?:credits|requisites|prerequisite|pre-requisite|corequisite|co-requisite|minimum|condition)/i.test(
              text,
            ),
          );
        const subjectIds = [
          ...new Set(
            metadata.toArray().flatMap((el) => {
              const id = $(el).attr("data-subject");
              return id ? [id] : [];
            }),
          ),
        ];
        rule[mode].push({
          collegeId,
          collegeName,
          courseCodes,
          subjectIds,
          details,
        });
      });
    if (!rule.home.length)
      throw new Error("The receiving course evidence is missing.");
    if (!unreadableHost) groups.push(rule);
  });
  return groups;
}
