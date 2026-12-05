import { describe, expect, it } from "vitest";
import { bmccDirectory, parseBmccPaths } from "./directory";

describe("official program agreements", () => {
  const table = (body: string) => '<table><tr><th>BMCC Program</th><th>Transfer Institution</th><th>Transfer Program</th></tr>' + body + '</table>';
  it("keeps distinct receiving degrees, skips non-CUNY destinations, and limits evidence links to the college", () => {
    const row = (college: string, degree: string) => '<tr><td><a href="https://unrelated.example">Computer Science (AS)</a></td><td>' + college + '</td><td>' + degree + '</td></tr>';
    const paths = parseBmccPaths(table(row("CUNY City College", "Physics") + row("CUNY City College", "Physics") + row("CUNY City College", "Mathematics") + row("Other College", "Other")));
    expect(paths.map(p => p.to)).toEqual(["Physics", "Mathematics"]);
    expect(paths.every(p => p.url === bmccDirectory)).toBe(true);
  });
  it("surfaces an unrecognizable source layout", () => {
    expect(() => parseBmccPaths("<table><tr><td>Unexpected</td></tr></table>")).toThrow();
  });
});
