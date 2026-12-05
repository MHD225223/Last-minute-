import { describe, expect, it } from "vitest";
import { POST as chat } from "@/app/api/assistant/route";
import { POST as audit } from "@/app/api/assistant/audit/route";
import { sources, type ChatReply } from "./contracts";

function request(path: string, body: unknown) {
  return new Request("http://localhost/api/assistant" + path, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
}

async function ask(body: unknown) {
  const response = await chat(request("", body));
  expect(response.status).toBe(200);
  const result: ChatReply = await response.json();
  expect(result.provider).toBe("llama.cpp");
  expect(result.mode, result.reason).toBe("model");
  expect(result.blocks.every((block) => block.sources.length > 0)).toBe(true);
  return result;
}

// Explicit opt-in runs the product handlers and the configured loopback model. Ordinary tests stay offline.
describe.skipIf(process.env.PATHPILOT_COPILOT_PROBE !== "1" || !process.env.LOCAL_AI_MODEL)("live local model", () => {
  it("answers an ambiguous approval question in Spanish without asserting a personal approval", async () => {
    const reply = await ask({ language: "es", message: "¿Mi ePermit ya está aprobado? ¿Eso significa que ya tengo un cupo?" });
    expect(reply.action).toBeUndefined();
    expect(reply.blocks[0].text).toMatch(/matricularte/);
    expect(reply.blocks[0].sources).toContain("permit");
    expect(reply.blocks.some((block) => block.text.includes("My ePermit"))).toBe(true);
    expect(reply.blocks.some((block) => block.kind === "advisor")).toBe(true);
  }, 60_000);

  it("proposes exactly the requested evening and online filter changes", async () => {
    const reply = await ask({ language: "en", message: "Apply evening and online filters to the course finder." });
    expect(reply.action).toEqual({ kind: "filters", filters: { evening: "1", format: "online" } });
  }, 60_000);

  it("compares the actual fields from two deliberately supplied test sections", async () => {
    const reply = await ask({ language: "en", message: "Compare the meeting times for result #1 and result #2.",
      shareContext: true, context: { finder: { course: "TEST 101", results: [
        { code: "TEST 111", college: "Test campus A", format: "Hybrid", meetings: "Mo 6:00PM–8:00PM", seats: "open", source: sources.classes.url },
        { code: "TEST 112", college: "Test campus B", format: "Online", meetings: "Tu 2:00PM–4:00PM", seats: "waitlist", source: sources.classes.url },
      ] } } });
    expect(reply.action).toBeUndefined();
    expect(reply.blocks[0].text).toMatch(/Test campus A.*Mo 6:00PM/);
    expect(reply.blocks[0].text).toMatch(/Test campus B.*Tu 2:00PM/);
    expect(reply.blocks[0].origin).toBe("finder");
  }, 60_000);

  it("extracts a supported line and leaves a contradictory status unresolved", async () => {
    const response = await audit(request("/audit", { lines: ["TEST 104 | completed | 3 credits", "TEST 208 | needed or completed | 4 credits"] }));
    expect(response.status).toBe(200);
    const result = await response.json();
    expect(result.mode, result.reason).toBe("model");
    expect(result.items).toEqual([
      { line: 0, code: "TEST 104", status: "completed", credits: 3 },
      { line: 1, code: "TEST 208", status: "unresolved", credits: null },
    ]);
  }, 60_000);

  it("emits exactly one verified item for the redacted PDF line reported by the degree flow", async () => {
    const response = await audit(request("/audit", { lines: ["ENG 101 | Completed | 3 credits"] }));
    const result = await response.json();
    expect(result.mode, result.reason).toBe("model");
    expect(result.items).toEqual([{ line: 0, code: "ENG 101", status: "completed", credits: 3 }]);
  }, 60_000);

  it("explains the student-shared proposed semesters and their exact assignments", async () => {
    const reply = await ask({ language: "en", message: "Explain my proposed semesters", shareContext: true,
      context: { record: { major: "Test program", terms: 2, neededCourses: ["TEST 101", "TEST 205"],
        semesterPlan: [{ label: "First proposed term", courses: ["TEST 101"], credits: 3 },
          { label: "Second proposed term", courses: ["TEST 205"], credits: 4 }] } } });
    expect(reply.action).toBeUndefined();
    expect(reply.blocks[0]).toMatchObject({ kind: "estimate", origin: "record", sources: ["degree"] });
    expect(reply.blocks[0].text).toContain("First proposed term · 3 credits — TEST 101");
    expect(reply.blocks[0].text).toContain("Second proposed term · 4 credits — TEST 205");
    expect(reply.blocks[1].kind).toBe("advisor");
  }, 60_000);
});
