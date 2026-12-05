import { describe, expect, it } from "vitest";
import { demoProvider } from "../data/provider";
import { evaluateOptions } from "./options";
import type { Meeting } from "../data/types";
const candidates = demoProvider
  .findEquivalents("c-home-math101", "2027-spring")
  .flatMap((r) =>
    r.sections.map((section) => ({
      ...r,
      ...demoProvider.getSection(section.id)!,
      collegeName: "Demo Host College A",
    })),
  );
describe("required conditions before preferences", () => {
  it("blocks an evening section when its required lab conflicts", () => {
    const blocked: Meeting = {
      weekday: 4,
      start: "18:30",
      end: "19:30",
      startDate: "2027-01-25",
      endDate: "2027-05-10",
      kind: "lecture",
    };
    const result = evaluateOptions(candidates, {
      blocked: [blocked],
      delivery: "any",
      preferredTime: "evening",
    });
    expect(result.excluded.map((o) => o.section.id)).toContain(
      "s-a110-evening",
    );
    expect(result.matches.map((o) => o.section.id)).toEqual(["s-a110-01"]);
    expect(result.uncertain.map((o) => o.section.id)).toEqual(["s-a110-tba"]);
  });
  it("changes preference ordering without promoting unknown records", () => {
    const result = evaluateOptions(candidates, {
      blocked: [],
      delivery: "any",
      preferredTime: "evening",
    });
    expect(result.matches[0].section.id).toBe("s-a110-evening");
    expect(result.matches[0].reasons).toContain(
      "All recorded meetings fit your evening preference",
    );
    expect(result.uncertain).toHaveLength(1);
  });
  it("applies required delivery format and sorts ties deterministically", () => {
    expect(
      evaluateOptions(candidates, {
        blocked: [],
        delivery: "online-async",
        preferredTime: "any",
      }).matches,
    ).toEqual([]);
    const preferences = {
      blocked: [],
      delivery: "any" as const,
      preferredTime: "any" as const,
    };
    expect(
      evaluateOptions([...candidates].reverse(), preferences).matches.map(
        (o) => o.section.id,
      ),
    ).toEqual(
      evaluateOptions(candidates, preferences).matches.map((o) => o.section.id),
    );
  });
});
