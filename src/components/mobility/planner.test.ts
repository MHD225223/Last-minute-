import { load } from "cheerio";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MTA_OUTAGES, MTA_PLANNER } from "@/lib/mobility/campuses";
import { MobilityPlanner } from "./planner";

function page(initialCollege: string, routingAvailable: boolean, unknownCollege = false, returnHref?: string | null) {
  return load(renderToStaticMarkup(createElement(MobilityPlanner, { initialCollege, routingAvailable, unknownCollege, returnHref })));
}

describe("student-facing route coverage", () => {
  it("offers destination-specific directions and building evidence when in-app routing is disabled", () => {
    const $ = page("BAR01", false);
    expect($("#travel-address")).toHaveLength(0);
    expect($("#destination-campus option:selected").val()).toBe("BAR01");
    expect($("aside").text()).toContain("Newman Vertical Campus");
    expect($("a").map((_, a) => $(a).attr("href")).get()).toEqual(expect.arrayContaining([MTA_OUTAGES, MTA_PLANNER]));
    const external = new URL($('a[href^="https://www.google.com/maps/dir/"]').attr("href")!);
    expect(external.searchParams.get("travelmode")).toBe("transit");
    expect(external.searchParams.get("destination")).toContain("55 Lexington");
    expect([...external.searchParams.keys()].sort()).toEqual(["api", "destination", "travelmode"]);
  });
  it("keeps an unknown host unselected and requires consent for address lookups", () => {
    const $ = page("", true, true);
    expect($("#destination-campus option:selected").val()).toBe("");
    expect($(".notice").text()).toContain("linked college");
    expect($('input[type="checkbox"][required]').is(":checked")).toBe(false);
    expect($("a").filter((_, a) => $(a).text().includes("CUNY campus map"))).toHaveLength(1);
    expect($("a").filter((_, a) => $(a).text() === "Return to my course search")).toHaveLength(0);
  });
  it.each([true, false])("renders a same-tab Finder return action with routing available = %s", (available) => {
    const href = "/finder?college=CTY01&term=1272&q=CSC+10000&priority=walking";
    const $ = page("BAR01", available, false, href);
    const link = $("a").filter((_, a) => $(a).text() === "Return to my course search");
    expect(link).toHaveLength(1);
    expect(link.attr("href")).toBe(href);
    expect(link.attr("target")).toBeUndefined();
  });
});
