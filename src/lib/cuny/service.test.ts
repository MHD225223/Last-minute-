import { afterEach, describe, expect, it, vi } from "vitest";
import { getSections } from "./service";

afterEach(() => vi.unstubAllGlobals());
describe("public CUNY form integration", () => {
  it("preserves native form semantics without submitting unchecked filters", async () => {
    const directory = '<input name="inst_selection" value="CTY01"><label for="CTY01">City College</label><select name="term_value"><option value="1272">2027 Spring Term</option></select>';
    const criteria = '<form><input type="checkbox" name="ModeOfIns" value="P"><input type="checkbox" name="daysOfWeekCheck" value="Mon"><input type="hidden" name="selectedSubjectName"><input type="text" name="meetingStartText"><select name="subject_name"><option value="CMSC">Computer Science</option></select><select name="courseCareer"><option value="UGRD">Undergraduate</option></select></form>';
    const fetcher = vi.fn(async (url: string, options: RequestInit) => {
      if (url.endsWith("search.jsp")) return new Response(directory, { headers: { "content-type": "text/html", "set-cookie": "JSESSIONID=public-test-session; HttpOnly" } });
      const body = options.body as URLSearchParams;
      if (body.has("next_btn")) return new Response(criteria, { headers: { "content-type": "text/html" } });
      expect(body.get("subject_name")).toBe("CMSC");
      expect(body.has("ModeOfIns")).toBe(false);
      expect(body.has("daysOfWeekCheck")).toBe(false);
      expect(body.has("meetingStartText")).toBe(true);
      expect((options.headers as Record<string,string>).cookie).toContain("JSESSIONID=");
      return new Response('<div class="display-error">The search returns no results that match the criteria specified.</div>', { headers: { "content-type": "text/html" } });
    });
    vi.stubGlobal("fetch", fetcher);
    const result = await getSections("CTY01", "1272", "CMSC");
    expect(result.sections).toEqual([]);
    expect(JSON.stringify(result)).not.toContain("public-test-session");
    const before = fetcher.mock.calls.length;
    await getSections("CTY01", "1272", "CMSC");
    expect(fetcher.mock.calls).toHaveLength(before);
  });
  it("rejects caller-provided URLs before making a source request", async () => {
    const fetcher = vi.fn(); vi.stubGlobal("fetch", fetcher);
    expect(() => getSections("https://evil.example", "1272", "CMSC")).toThrow();
    expect(fetcher).not.toHaveBeenCalled();
  });
});
