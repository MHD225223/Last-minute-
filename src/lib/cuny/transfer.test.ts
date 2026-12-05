import { describe, expect, it } from "vitest";
import { parseIncomingRules } from "./transfer-parser";
describe("incoming CUNY equivalencies", () => {
  it("preserves host-to-home direction and multi-course requirements", () => {
    const card = (code: string, college: string, id: string, subject: string) =>
      `<div class="card"><h3 class="card-header"><strong>${code}</strong><span class="g-color-orange">${college}</span></h3><div class="card-block"><div class="small">Credits: 3</div><div class="small">Prerequisite: prior course</div><div data-institution="${id}" data-institutionname="${college}" data-subject="${subject}"></div></div></div>`;
    const html = `<div id="nav-rules"><div class="tab-pane"><h2>This is the credit that will be given upon transfer...</h2>${card("CSC 10000", "City College", "CTY01", "CMSC")}<h2>..If this course is taken</h2>${card("CIS 2300", "Baruch College", "BAR01", "CMIS")}</div><div class="tab-pane"><h2>This is the credit that will be given upon transfer...</h2>${card("CSC 10000", "City College", "CTY01", "CMSC")}${card("ENGR 10100", "City College", "CTY01", "EGNG")}<h2>..If this course is taken</h2>${card("SCI 120", "BMCC", "BMC01", "SCIE")}</div></div>`;
    const rules = parseIncomingRules(html, "CTY01");
    expect(rules[0].home.map((c) => c.courseCodes)).toEqual([["CSC 10000"]]);
    expect(rules[0].hosts[0].collegeId).toBe("BAR01");
    expect(rules[1].home).toHaveLength(2);
    expect(rules[0].hosts[0].details).toContain("Prerequisite: prior course");
  });
  it("does not accept a receiving page for another home college", () => {
    expect(() =>
      parseIncomingRules(
        '<div id="nav-rules"><div class="tab-pane"><h2>This is the credit that will be given upon transfer...</h2><div class="card"><h3 class="card-header"><strong>CSC 10000</strong></h3><div class="card-block"><div data-institution="BAR01" data-institutionname="Baruch"></div></div></div><h2>If this course is taken</h2></div></div>',
        "CTY01",
      ),
    ).toThrow();
  });
  it("reads dotted subject codes and drops only an unreadable rule, never part of a combination", () => {
    const card = (code: string, college: string, id: string, subject: string) =>
      `<div class="card"><h3 class="card-header"><strong>${code}</strong><span class="g-color-orange">${college}</span></h3><div class="card-block"><div class="small">Credits: 3</div><div class="small">Prerequisite: prior course</div><div data-institution="${id}" data-institutionname="${college}" data-subject="${subject}"></div></div></div>`;
    const home = card("ENG 201", "Borough of Manhattan CC", "BMC01", "ENG");
    const pane = (hosts: string) => `<div class="tab-pane"><h2>This is the credit that will be given upon transfer...</h2>${home}<h2>..If this course is taken</h2>${hosts}</div>`;
    const html = `<div id="nav-rules">${pane(card("ENGL. 1012", "Brooklyn College", "BKL01", "ENGL"))}${pane(card("ENG 102", "Hunter College", "HTR01", "ENGL") + '<div class="card"><h3 class="card-header">Unreadable</h3><div class="card-block"></div></div>')}</div>`;
    const rules = parseIncomingRules(html, "BMC01");
    expect(rules).toHaveLength(1);
    expect(rules[0].hosts[0].courseCodes).toEqual(["ENGL 1012"]);
  });
});
