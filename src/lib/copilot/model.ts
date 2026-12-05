import { isObject, type FallbackReason, type Provider } from "./contracts";
import { limitedJson } from "./http";

interface Config {
  provider: Provider;
  model: string;
  endpoint: string;
  key?: string;
}
type Environment = Readonly<Record<string, string | undefined>>;

function localEndpoint(base: string | undefined, path: string, operation: string): string | null {
  if (!base) return null;
  try {
    const url = new URL(base);
    const loopback = url.hostname === "localhost" || url.hostname === "[::1]" || /^127(?:\.\d{1,3}){3}$/.test(url.hostname);
    if (!loopback || !["http:", "https:"].includes(url.protocol) || url.username || url.password ||
      url.search || url.hash || url.pathname.replace(/\/$/, "") !== path) return null;
    if (url.hostname === "localhost") url.hostname = "127.0.0.1";
    return url.origin + path + operation;
  } catch { return null; }
}

function config(env: Environment): Config | null {
  if (env.LOCAL_AI_BASE_URL || env.LOCAL_AI_MODEL) {
    const endpoint = localEndpoint(env.LOCAL_AI_BASE_URL, "/v1", "/chat/completions");
    return endpoint && env.LOCAL_AI_MODEL?.trim() ? { provider: "llama.cpp", endpoint, model: env.LOCAL_AI_MODEL.trim() } : null;
  }
  if (env.OLLAMA_MODEL) {
    const endpoint = localEndpoint(env.OLLAMA_BASE_URL || "http://127.0.0.1:11434", "", "/api/chat");
    const model = env.OLLAMA_MODEL.trim();
    return endpoint && model && !/(?:[-:]cloud\b|@.*ollama\.com)/i.test(model) ? { provider: "Ollama", endpoint, model } : null;
  }
  if (env.GEMINI_API_KEY && env.GEMINI_MODEL && /^[A-Za-z0-9._-]{1,100}$/.test(env.GEMINI_MODEL)) {
    return { provider: "Gemini", model: env.GEMINI_MODEL, key: env.GEMINI_API_KEY,
      endpoint: "https://generativelanguage.googleapis.com/v1beta/models/" + env.GEMINI_MODEL + ":generateContent" };
  }
  return null;
}

export function configuredProvider(env: Environment = process.env): Provider | null {
  return config(env)?.provider ?? null;
}

export interface ModelTask {
  system: string;
  input: unknown;
  schema: Record<string, unknown>;
  maxTokens: number;
}

function requestBody(target: Config, task: ModelTask) {
  const content = JSON.stringify(task.input);
  const messages = [{ role: "system", content: task.system }, { role: "user", content }];
  if (target.provider === "llama.cpp") {
    return { model: target.model, messages, stream: false, temperature: 0, max_tokens: task.maxTokens,
      chat_template_kwargs: { enable_thinking: false },
      response_format: { type: "json_object", schema: task.schema } };
  }
  if (target.provider === "Ollama") {
    return { model: target.model, messages, stream: false, format: task.schema, think: false,
      options: { temperature: 0, num_predict: task.maxTokens } };
  }
  return {
    contents: [{ role: "user", parts: [{ text: content }] }],
    systemInstruction: { parts: [{ text: task.system }] },
    generationConfig: { maxOutputTokens: task.maxTokens, responseMimeType: "application/json", responseJsonSchema: task.schema },
  };
}

function responseContent(provider: Provider, payload: unknown): unknown {
  if (!isObject(payload)) return;
  if (provider === "Ollama" && isObject(payload.message) && payload.done !== false) return payload.message.content;
  if (provider === "llama.cpp" && Array.isArray(payload.choices)) {
    const choice: unknown = payload.choices[0];
    if (isObject(choice) && isObject(choice.message)) return choice.message.content;
  }
  if (provider === "Gemini" && Array.isArray(payload.candidates)) {
    const candidate: unknown = payload.candidates[0];
    if (isObject(candidate) && isObject(candidate.content) && Array.isArray(candidate.content.parts)) {
      return candidate.content.parts.flatMap((part: unknown) =>
        isObject(part) && part.thought !== true && typeof part.text === "string" ? [part.text] : []).join("");
    }
  }
}

type ModelResult =
  | { ok: true; provider: Provider; value: unknown }
  | { ok: false; provider: Provider | null; reason: FallbackReason };

let inFlight = 0;

export async function runModel(task: ModelTask, requestSignal: AbortSignal): Promise<ModelResult> {
  const target = config(process.env);
  if (!target) return { ok: false, provider: null, reason: "unconfigured" };
  const provider = target.provider;
  if (inFlight >= 2) return { ok: false, provider, reason: "busy" };
  inFlight++;
  try {
    const signal = AbortSignal.any([requestSignal, AbortSignal.timeout(provider === "Gemini" ? 25_000 : 50_000)]);
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (target.key) headers["x-goog-api-key"] = target.key;
    const response = await fetch(target.endpoint, {
      method: "POST", redirect: "error", cache: "no-store", headers, signal,
      body: JSON.stringify(requestBody(target, task)),
    });
    if (!response.ok) {
      await response.body?.cancel();
      return { ok: false, provider, reason: "unavailable" };
    }
    try {
      const content = responseContent(provider, await limitedJson(response.body, 98_304, signal));
      if (typeof content === "string") return { ok: true, provider, value: JSON.parse(content) };
    } catch { /* Discard provider bodies, including incomplete or unsupported output. */ }
    return { ok: false, provider, reason: signal.aborted ? "unavailable" : "unusable" };
  } catch {
    return { ok: false, provider, reason: "unavailable" };
  } finally {
    inFlight--;
  }
}
