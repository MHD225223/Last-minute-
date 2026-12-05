import { useEffect, useRef, useState } from "react";
import { isObject, sources, type AcademicContext, type ChatReply, type Language, type Provider } from "@/lib/copilot/contracts";
import { readAction } from "@/lib/copilot/actions";
import { builtinReply } from "@/lib/copilot/guidance";
import { limitedJson } from "@/lib/copilot/http";
import { chatPayload, messageLimit, singleLine } from "@/lib/copilot/input";

export interface Turn {
  id: number;
  question: string;
  language: Language;
  reply?: ChatReply;
  cancelled?: boolean;
}

function providerName(value: unknown): Provider | null {
  return value === "Ollama" || value === "llama.cpp" || value === "Gemini" ? value : null;
}

export async function getProvider(signal: AbortSignal) {
  const response = await fetch("/api/assistant", { cache: "no-store", signal });
  if (!response.ok) throw new Error();
  const meta = await limitedJson(response.body, 1024, signal);
  if (!isObject(meta) || !("provider" in meta)) throw new Error();
  return providerName(meta.provider);
}

function validReply(value: unknown): value is ChatReply {
  if (!isObject(value) || (value.mode !== "model" && value.mode !== "builtin") ||
    (value.language !== "en" && value.language !== "es") || !Array.isArray(value.blocks) ||
    !value.blocks.length || value.blocks.length > 5 || (value.mode === "model" && !providerName(value.provider))) return false;
  return value.blocks.every((block: unknown) => isObject(block) &&
    (block.kind === "evidence" || block.kind === "advisor" || block.kind === "estimate") &&
    typeof block.text === "string" && block.text.length <= 4096 && Array.isArray(block.sources) &&
    block.sources.length > 0 && block.sources.every((id: unknown) => typeof id === "string" && Object.hasOwn(sources, id)));
}

export function useChat() {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [busy, setBusy] = useState(false);
  const sequence = useRef(0);
  const previous = useRef<string[]>([]);
  const running = useRef<AbortController | null>(null);
  useEffect(() => () => running.current?.abort(), []);

  function stop() {
    if (!running.current) return;
    running.current.abort();
    running.current = null;
    setBusy(false);
    setTurns((list) => list.map((turn) => turn.reply ? turn : { ...turn, cancelled: true }));
  }

  function clearPrevious() { previous.current = []; }

  async function send(text: string, language: Language, share: boolean, context: AcademicContext, replaceLast = false) {
    const message = singleLine(text.replace(/[\n\r\t]+/g, " "), messageLimit);
    if (!message || running.current) return;
    const id = ++sequence.current;
    const controller = new AbortController();
    running.current = controller;
    setBusy(true);
    const payload = chatPayload(message, language, previous.current, share, context);
    setTurns((list) => [...(replaceLast ? list.slice(0, -1) : list).slice(-11), { id, question: message, language }]);
    try {
      const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(55_000)]);
      const response = await fetch("/api/assistant", { method: "POST", credentials: "same-origin", cache: "no-store",
        headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload), signal });
      if (!response.ok) throw new Error();
      const result = await limitedJson(response.body, 32_768, signal);
      if (!validReply(result)) throw new Error();
      if (controller.signal.aborted) return;
      const reply = { ...result, provider: providerName(result.provider), action: readAction(result.action) };
      setTurns((list) => list.map((turn) => turn.id === id ? { ...turn, reply } : turn));
      previous.current = share ? [] : [...previous.current.slice(-1), message];
    } catch {
      if (controller.signal.aborted) return;
      const reply = builtinReply(payload, "connection", null);
      setTurns((list) => list.map((turn) => turn.id === id ? { ...turn, reply } : turn));
    } finally {
      if (running.current === controller) {
        running.current = null;
        setBusy(false);
      }
    }
  }

  /** Answer the latest question again in another language, replacing the old answer. */
  function translateLast(language: Language, context: AcademicContext) {
    const last = turns.at(-1);
    if (!last || last.language === language || running.current) return;
    previous.current = previous.current.slice(0, -1);
    void send(last.question, language, false, context, true);
  }

  return { turns, busy, send, stop, clearPrevious, translateLast };
}
