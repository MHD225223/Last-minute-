import { expect, it } from "vitest";
import { parseSections } from "./parser";
it("counts identical co-taught meeting rows as one attendance obligation", () => {
  const html = `<span><a id="imageDivLink0"></a>CSCI 12700 - Introduction: Computer Science</span><div id="contentDivImg0"><table class="classinfo"><tbody><tr><td data-label="Class"><a href="CFSearchToolController?class_number_searched=MzMwNA==">3304</a></td><td data-label="Section">01-LEC Regular</td><td data-label="DaysAndTimes">Tu 10:00AM - 11:15AM<br>Tu 10:00AM - 11:15AM</td><td data-label="Meeting Dates">01/28/2027 - 05/27/2027<br>01/28/2027 - 05/27/2027</td><td data-label="Room">North Bldg 118<br>North Bldg 118</td><td data-label="Instructor">Instructor A<br>Instructor B</td><td data-label="Instruction Mode">In Person</td><td data-label="Status"><img src="images/status_open.gif" title="Open"></td></tr></tbody></table></div>`;
  const [section] = parseSections(
    html,
    {
      collegeId: "HTR01",
      collegeName: "Hunter College",
      termId: "1272",
      termName: "2027 Spring Term",
    },
    "2026-12-05T00:00:00Z",
  );
  expect(section.meetings).toHaveLength(1);
  expect(section.instructors).toEqual(["Instructor A", "Instructor B"]);
});
