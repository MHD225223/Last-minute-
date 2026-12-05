import { isSameOriginRequest } from "../request-origin";

class InputError extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}

export function jsonResponse(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
}

export async function limitedJson(body: ReadableStream<Uint8Array> | null, limit: number, signal: AbortSignal): Promise<unknown> {
  if (!body) throw new InputError(400, "Send a JSON object.");
  const reader = body.getReader();
  const cancel = () => { void reader.cancel().catch(() => undefined); };
  signal.addEventListener("abort", cancel, { once: true });
  try {
    const decoder = new TextDecoder("utf-8", { fatal: true });
    let text = "";
    let size = 0;
    for (;;) {
      signal.throwIfAborted();
      const part = await reader.read();
      signal.throwIfAborted();
      if (part.done) return JSON.parse(text + decoder.decode());
      size += part.value.byteLength;
      if (size > limit) {
        cancel();
        throw new InputError(413, "The submitted text is too long.");
      }
      text += decoder.decode(part.value, { stream: true });
    }
  } finally {
    signal.removeEventListener("abort", cancel);
    reader.releaseLock();
  }
}

export async function requestJson(request: Request): Promise<unknown> {
  if (!isSameOriginRequest(request)) {
    throw new InputError(403, "Open the Copilot in this workspace.");
  }
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    throw new InputError(415, "Send JSON text.");
  }
  const limit = 32_768;
  if (Number(request.headers.get("content-length")) > limit) throw new InputError(413, "The submitted text is too long.");
  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(8_000)]);
  try {
    return await limitedJson(request.body, limit, signal);
  } catch (error) {
    if (error instanceof InputError) throw error;
    if (signal.aborted) throw new InputError(408, "The request timed out.");
    throw new InputError(400, "Send a valid JSON object.");
  }
}

export function inputErrorResponse(error: unknown): Response {
  if (error instanceof InputError) return jsonResponse({ error: error.message }, error.status);
  return jsonResponse({ error: "The request could not be completed." }, 500);
}
