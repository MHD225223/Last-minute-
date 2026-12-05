import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as chat } from "@/app/api/assistant/route";
import { POST as audit } from "@/app/api/assistant/audit/route";
import { configuredProvider } from "./model";

const modelEnv = ["LOCAL_AI_BASE_URL", "LOCAL_AI_MODEL", "OLLAMA_BASE_URL", "OLLAMA_MODEL", "GEMINI_MODEL", "GEMINI_API_KEY"];
beforeEach(() => { for (const key of modelEnv) vi.stubEnv(key, ""); });
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

function request(body: unknown, headers: Record<string, string> = {}) {
  return new Request("http://localhost/api/assistant", {
    method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body),
  });
}
function llama() {
  vi.stubEnv("LOCAL_AI_BASE_URL", "http://127.0.0.1:3016/v1");
  vi.stubEnv("LOCAL_AI_MODEL", "test-model");
}
function completion(value: unknown) {
  return Response.json({ choices: [{ message: { content: JSON.stringify(value) } }] });
}

describe("bounded assistant routes", () => {
  it.each([["chat", chat, { message: "Help" }], ["audit", audit, { lines: ["TEST 101 | needed"] }]] as const)(
    "accepts the real browser Host for %s behind Next's internal localhost URL", async (_name, handler, body) => {
      const sameHost = { host: "127.0.0.1:3014", origin: "http://127.0.0.1:3014" };
      expect((await handler(request(body, sameHost))).status).toBe(200);
      for (const origin of ["http://localhost", "https://127.0.0.1:3014", "http://127.0.0.1:3015", "http://other.example", "null"]) {
        expect((await handler(request(body, { ...sameHost, origin, "x-forwarded-host": "other.example" }))).status).toBe(403);
      }
      expect((await handler(request(body, { ...sameHost, host: "elsewhere@127.0.0.1:3014" }))).status).toBe(403);
      expect((await handler(request(body, { ...sameHost, "sec-fetch-site": "cross-site" }))).status).toBe(403);
    });
  it("returns source-linked built-in guidance when unconfigured, including precise Spanish permit guidance", async () => {
    const fetcher = vi.fn(); vi.stubGlobal("fetch", fetcher);
    const response = await chat(request({ message: "¿El ePermit aprobado me garantiza un cupo?", language: "es" }));
    expect(response.headers.get("cache-control")).toContain("no-store");
    const reply = await response.json();
    expect(reply).toMatchObject({ mode: "builtin", reason: "unconfigured", provider: null, language: "es" });
    expect(reply.blocks[0].text).toContain("matricularte");
    expect(reply.blocks[0].sources).toContain("permit");
    expect(fetcher).not.toHaveBeenCalled();
  });
  it("rejects malformed, oversized, cross-site, and non-JSON input before a model call", async () => {
    const fetcher = vi.fn(); vi.stubGlobal("fetch", fetcher);
    expect((await chat(request({ message: "hello" }, { "content-type": "text/plain" }))).status).toBe(415);
    expect((await chat(request({ message: "hello" }, { origin: "https://elsewhere.example" }))).status).toBe(403);
    expect((await chat(request({ message: "a".repeat(39_000) }))).status).toBe(413);
    expect((await chat(new Request("http://localhost/api/assistant", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{" }))).status).toBe(400);
    expect((await audit(request({ lines: Array(81).fill("TEST 101") }))).status).toBe(400);
    expect(fetcher).not.toHaveBeenCalled();
  });
  it("sends only consented fields to the fixed llama.cpp endpoint, with a deadline and no redirects", async () => {
    llama();
    const fetcher = vi.fn<(url: string, init: RequestInit) => Promise<Response>>().mockResolvedValue(completion({ evidence: ["general"] }));
    vi.stubGlobal("fetch", fetcher);
    const record = { major: "SENSITIVE_TEST_SUMMARY", neededCourses: ["TEST 101"], rawPdf: "SENSITIVE_RAW" };
    await chat(request({ message: "Hello", shareContext: false, context: { record } }));
    await chat(request({ message: "Hello", shareContext: true, context: { record } }));
    expect(fetcher.mock.calls[0][0]).toBe("http://127.0.0.1:3016/v1/chat/completions");
    expect(fetcher.mock.calls[0][1]).toMatchObject({ redirect: "error", cache: "no-store", method: "POST" });
    expect(fetcher.mock.calls[0][1].signal).toBeInstanceOf(AbortSignal);
    expect(String(fetcher.mock.calls[0][1].body)).not.toContain("SENSITIVE_TEST_SUMMARY");
    expect(String(fetcher.mock.calls[1][1].body)).toContain("SENSITIVE_TEST_SUMMARY");
    expect(String(fetcher.mock.calls[1][1].body)).not.toContain("SENSITIVE_RAW");
  });
  it("rejects unsupported evidence, strips model prose and never follows a model URL", async () => {
    llama();
    const fetcher = vi.fn()
      .mockResolvedValueOnce(completion({ evidence: ["invented"], answer: "invented approval", destination: "//elsewhere.example" }))
      .mockResolvedValueOnce(completion({ evidence: ["permitSeat"], answer: "invented approval", destination: "/finder", filters: { evening: "1" } }));
    vi.stubGlobal("fetch", fetcher);
    for (const mode of ["builtin", "model"]) {
      const reply = await (await chat(request({ message: "Is my ePermit approved?" }))).json();
      expect(reply.mode).toBe(mode);
      expect(reply.action).toBeUndefined();
      expect(JSON.stringify(reply)).not.toContain("invented");
    }
  });
  it("preserves explicit filter intent when the model guesses different preferences", async () => {
    llama();
    vi.stubGlobal("fetch", vi.fn(async () => completion({ evidence: ["classSearch"], destination: "/finder",
      filters: { format: "hybrid", stepFree: "1", q: "random" } })));
    const reply = await (await chat(request({ message: "Aplica los filtros de tarde y en línea.", language: "es" }))).json();
    expect(reply.action).toEqual({ kind: "filters", filters: { evening: "1", format: "online" } });
  });
  it("handles an unreachable model and a bounded upstream response without leaking provider bodies", async () => {
    llama();
    vi.stubEnv("GEMINI_MODEL", "example"); vi.stubEnv("GEMINI_API_KEY", "test-value");
    const fetcher = vi.fn().mockRejectedValueOnce(new Error("internal detail"))
      .mockResolvedValueOnce(new Response("x".repeat(100_000)));
    vi.stubGlobal("fetch", fetcher);
    for (const reason of ["unavailable", "unusable"]) {
      const reply = await (await chat(request({ message: "Compare the rankings" }))).json();
      expect(reply).toMatchObject({ mode: "builtin", provider: "llama.cpp", reason });
      expect(JSON.stringify(reply)).not.toContain("internal detail");
    }
    expect(fetcher.mock.calls.map((call) => call[0])).toEqual(Array(2).fill("http://127.0.0.1:3016/v1/chat/completions"));
  });
  it("limits simultaneous model calls and releases capacity", async () => {
    llama();
    let release!: () => void;
    const wait = new Promise<void>((resolve) => { release = resolve; });
    const fetcher = vi.fn(async () => { await wait; return completion({ evidence: ["general"] }); });
    vi.stubGlobal("fetch", fetcher);
    const first = chat(request({ message: "Hello" })), second = chat(request({ message: "Hello" }));
    await vi.waitFor(() => expect(fetcher).toHaveBeenCalledTimes(2));
    try {
      const busy = await (await chat(request({ message: "Hello" }))).json();
      expect(busy.reason).toBe("busy");
    } finally { release(); await Promise.all([first, second]); }
    expect((await (await chat(request({ message: "Hello" }))).json()).mode).toBe("model");
  });
  it("maintains original audit indexes even when non-course lines are excluded from the model input", async () => {
    llama();
    const fetcher = vi.fn<(url: string, init: RequestInit) => Promise<Response>>().mockResolvedValue(completion({ items: [
      { line: 1, code: "TEST 101", status: "completed", credits: 3 }, { line: 2, code: "TEST 200", status: "completed", credits: 3 },
    ] }));
    vi.stubGlobal("fetch", fetcher);
    const reply = await (await audit(request({ lines: ["Test heading", "TEST 101 | completed | 3 credits", "TEST 200 | needed | 3 credits"] }))).json();
    expect(reply.items[0]).toEqual({ line: 0, code: "", status: "unresolved", credits: null });
    expect(reply.items[1].status).toBe("completed");
    expect(reply.items[2].status).toBe("unresolved");
    expect(String(fetcher.mock.calls[0][1].body)).not.toContain("Test heading");
    expect(JSON.stringify(reply)).not.toContain("|");
  });
});

describe("configured model endpoints", () => {
  it.each(["https://outside.example/v1", "http://127.0.0.1.evil.example/v1", "file:///v1", "http://user@localhost/v1",
    "http://localhost/v1?next=elsewhere", "http://localhost/other", "http://localhost/v1#secret"])("rejects unsafe local configuration %s", (base) => {
    expect(configuredProvider({ LOCAL_AI_BASE_URL: base, LOCAL_AI_MODEL: "local" })).toBeNull();
  });
  it("supports a loopback IPv6 Ollama server and a fixed hosted Gemini API", async () => {
    vi.stubEnv("OLLAMA_BASE_URL", "http://[::1]:11434"); vi.stubEnv("OLLAMA_MODEL", "local-test");
    const fetcher = vi.fn<(url: string, init: RequestInit) => Promise<Response>>().mockResolvedValue(Response.json({ done: true, message: { content: '{"evidence":["general"]}' } }));
    vi.stubGlobal("fetch", fetcher);
    expect((await (await chat(request({ message: "Help" }))).json()).provider).toBe("Ollama");
    expect(fetcher.mock.calls[0][0]).toBe("http://[::1]:11434/api/chat");
    vi.stubEnv("OLLAMA_MODEL", ""); vi.stubEnv("GEMINI_API_KEY", "test-key"); vi.stubEnv("GEMINI_MODEL", "test-model");
    fetcher.mockResolvedValueOnce(Response.json({ candidates: [{ content: { parts: [{ text: '{"evidence":["general"]}' }] } }] }));
    expect((await (await chat(request({ message: "Help" }))).json()).provider).toBe("Gemini");
    expect(fetcher.mock.calls[1][0]).toBe("https://generativelanguage.googleapis.com/v1beta/models/test-model:generateContent");
    expect(fetcher.mock.calls[1][1].headers).toHaveProperty("x-goog-api-key", "test-key");
    expect(String(fetcher.mock.calls[1][1].body)).not.toContain("test-key");
  });
});
