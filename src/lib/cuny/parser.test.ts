import { describe, expect, it } from "vitest";
import { parseDirectory, parseSections, parseSubjects } from "./parser";

describe("official Global Search responses", () => {
  it("reads current institution, term, and subject identifiers from the source", () => {
    const directory = parseDirectory(
      `<input name="inst_selection" value="CTY01"><label for="CTY01">City College</label><select name="term_value"><option value="1272">2027 Spring Term</option></select>`,
    );
    expect(directory.colleges).toEqual([{ id: "CTY01", name: "City College" }]);
    expect(directory.terms).toEqual([{ id: "1272", name: "2027 Spring Term" }]);
    expect(
      parseSubjects(
        `<select name="subject_name"><option value="CMSC">Computer Science</option></select>`,
      ),
    ).toEqual([{ id: "CMSC", name: "Computer Science" }]);
  });
  it("preserves all meeting rows and does not trust an incorrect status alt label", () => {
    const html = `<title>Global Class Search - Results</title><span><a id="imageDivLink0"></a>CSC 10200 - Introduction to Computing</span><div id="contentDivImg0"><table class="classinfo"><tbody><tr>
      <td data-label="Class"><a href="CFSearchToolController?class_number_searched=MjgyNTg=">28258</a></td><td data-label="Section">LL1-LEC Regular</td>
      <td data-label="DaysAndTimes">Tu 10:00AM - 11:40AM<br>TuTh 8:30AM - 9:20AM</td><td data-label="Room">NAC 7/107<br>Baskerville Hall 210</td><td data-label="Instructor">Instructor A<br>Instructor B</td><td data-label="Instruction Mode">In Person</td><td data-label="Meeting Dates">01/28/2027 - 05/27/2027<br>01/28/2027 - 05/27/2027</td><td data-label="Status"><img src="images/status_closed.gif" alt="Open" title="Closed"></td><td data-label="Course Topic">Introduction to Computing</td>
    </tr></tbody></table></div>`;
    const sections = parseSections(
      html,
      {
        collegeId: "CTY01",
        collegeName: "City College",
        termId: "1272",
        termName: "2027 Spring Term",
      },
      "2026-12-05T00:00:00Z",
    );
    expect(sections).toHaveLength(1);
    expect(sections[0].seatStatus).toBe("closed");
    expect(sections[0].courseCode).toBe("CSC 10200");
    expect(
      sections[0].meetings.map((m) => [m.weekday, m.start, m.end]),
    ).toEqual([
      [2, "10:00", "11:40"],
      [2, "08:30", "09:20"],
      [4, "08:30", "09:20"],
    ]);
    expect(sections[0].rooms).toHaveLength(2);
    expect(sections[0].sourceUrl).toMatch(/^https:\/\/globalsearch.cuny.edu\//);
    expect(sections[0].checkedAt).toBe("2026-12-05T00:00:00Z");
  });
  it("does not turn a source error into an empty successful result", () => {
    expect(() =>
      parseSections(
        "<title>Error</title><h1>Oops...</h1>",
        {
          collegeId: "CTY01",
          collegeName: "City College",
          termId: "1272",
          termName: "Spring",
        },
        "now",
      ),
    ).toThrow();
  });
});
