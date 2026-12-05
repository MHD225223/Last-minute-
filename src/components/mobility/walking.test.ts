import { load } from "cheerio";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { parseItineraries } from "@/lib/mobility/parse";
import type { TripPlan } from "@/lib/mobility/types";
import { Itineraries } from "./itineraries";

function render(legs: unknown[], emptyReason: TripPlan["emptyReason"] = null) {
  const start = "2026-12-05T08:10:00Z";
  const trip = { startTime: start, endTime: "2026-12-05T08:25:00Z", legs };
  const itineraries = parseItineraries({ itineraries: [trip] }, start, false);
  return load(renderToStaticMarkup(createElement(Itineraries, {
    collegeName: "Hunter College",
    plan: { kind: "plan", collegeId: "HTR01", checkedAt: start, requestedTime: start, wheelchair: false, arriveBy: false, emptyReason, itineraries },
  })));
}

describe("walking evidence on a route card", () => {
  it("shows the subtotal and names the missing Parkchester transfer before the route is expanded", () => {
    const $ = render([
      { mode: "WALK", from: { name: "START" }, to: { name: "MAIN ST/MELBOURNE AV" }, distance: 672 },
      { mode: "BUS", displayName: "Q44-SBS" },
      { mode: "WALK", from: { name: "HUGH J GRANT CIR/CROSS BRONX SERVICE RD" }, to: { name: "Parkchester" } },
      { mode: "SUBWAY", displayName: "6" },
      { mode: "WALK", from: { name: "68 St-Hunter College" }, to: { name: "END" }, distance: 85 },
    ]);
    expect($("dt").filter((_, el) => $(el).text() === "Total walking estimate").next().text()).toBe("Unknown");
    expect($("article").text()).toContain("Walking subtotal of 757 m across 2 of 3 legs");
    const breakdown = $('dl[aria-label="Distance by walking leg"]');
    expect(breakdown.parents("details")).toHaveLength(0);
    expect(breakdown.find("div").map((_, row) => [[$(row).find("dt").text(), $(row).find("dd").text()]]).get())
      .toEqual([
        ["Starting point to MAIN ST/MELBOURNE AV", "672 m"],
        ["HUGH J GRANT CIR/CROSS BRONX SERVICE RD to Parkchester", "Distance unknown"],
        ["68 St-Hunter College to Campus location", "85 m"],
      ]);
  });
  it("labels complete totals and makes the source of a derived leg estimate visible", () => {
    const $ = render([
      { mode: "WALK", steps: [{ distance: 100 }, { distance: 6 }, { distance: 7 }, { distance: 24 }] },
      { mode: "BUS", displayName: "M103" }, { mode: "WALK", distance: 160 },
    ]);
    expect($("dt").filter((_, el) => $(el).text() === "Total walking estimate").next().text()).toBe("297 m");
    expect($("article details").text()).toContain("137 m estimated from walking steps");
    expect($('dl[aria-label="Distance by walking leg"]')).toHaveLength(0);
  });
  it("does not show a zero subtotal when no distance is available", () => {
    const $ = render([{ mode: "WALK" }, { mode: "SUBWAY" }]);
    expect($("article").text()).toContain("Distance is unknown for every walking leg");
    expect($("article").text()).not.toContain("0 m");
  });
  it("explains a provider-flagged connection and offers no cancelled route for saving", () => {
    const $ = render([], "cancelled-walk");
    expect($(".notice").text()).toContain("Transitous marked a walking connection as cancelled on every route");
    expect($(".notice").text()).toContain("cannot map the transfer");
    expect($("article, button")).toHaveLength(0);
    expect(render([], "cancelled")(".notice").text()).toContain("cancelled trip or connection");
    expect(render([])(".notice").text()).not.toMatch(/cancelled/);
  });
});
