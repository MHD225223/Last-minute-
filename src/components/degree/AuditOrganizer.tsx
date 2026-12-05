import { useEffect, useRef, useState } from "react";
import { redactedCourseLine } from "@/lib/degree/extract";
import { MAX_AI_LINES, organizeSelectedCourses, type CourseSuggestion } from "@/lib/degree/requests";
import type { DraftCourse } from "@/lib/degree/record";
import { AuditSuggestionReview } from "./AuditSuggestionReview";

export function AuditOrganizer({ rows, onApply }: { rows: DraftCourse[]; onApply: (items: CourseSuggestion[]) => void }) {
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [suggestions, setSuggestions] = useState<CourseSuggestion[]>([]);
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => { pending.current?.abort(); pending.current = null; }, []);
  const options = rows.flatMap((row) => {
    const line = redactedCourseLine(row);
    return line ? [{ row, line }] : [];
  });
  const chosen = options.filter(({ line, row }) => selected.has(row.key + line));
  if (!options.length && !suggestions.length && !busy) return null;
  async function organize() {
    if (pending.current || !chosen.length) return;
    const controller = new AbortController();
    pending.current = controller;
    const timeout = window.setTimeout(() => controller.abort(), 25_000);
    setBusy(true);
    setSuggestions([]);
    setMessage("Organizing selected excerpts…");
    try {
      const result = await organizeSelectedCourses(chosen.map(({ row }) => row), controller.signal);
      if (pending.current !== controller || controller.signal.aborted) return;
      setSuggestions(result);
      setSelected(new Set());
      setMessage("Suggestions ready to compare with your draft.");
    } catch {
      if (pending.current === controller) setMessage("AI organization is unavailable. You can continue reviewing the local draft.");
    } finally {
      window.clearTimeout(timeout);
      if (pending.current === controller) { pending.current = null; setBusy(false); }
    }
  }
  return (
    <details className="degree-ai">
      <summary>Organize selected PDF excerpts with AI</summary>
      <p>Check the exact lines you want to send to the AI service, up to {MAX_AI_LINES}. You can review suggested statuses and credits before applying them.</p>
      <div className="degree-ai-lines">
        {options.map(({ row, line }) => {
          const key = row.key + line;
          return <label className="degree-check" key={row.key}>
            <input type="checkbox" checked={selected.has(key)} disabled={busy || (!selected.has(key) && chosen.length >= MAX_AI_LINES)}
              onChange={(e) => {
                const next = new Set(selected);
                if (e.target.checked) next.add(key); else next.delete(key);
                setSelected(next);
              }} />
            <span>{line}</span>
          </label>;
        })}
      </div>
      <button type="button" className="secondary" disabled={busy || !chosen.length} onClick={() => void organize()}>
        Send selected lines to AI{chosen.length > 0 ? " (" + chosen.length + ")" : ""}
      </button>
      <p className="degree-feedback" role="status">{message}</p>
      {suggestions.length > 0 && <AuditSuggestionReview rows={rows} suggestions={suggestions} onApply={(changes) => {
        onApply(changes);
        setSuggestions((items) => items.filter((s) => !changes.includes(s)));
        setMessage("Applied " + changes.length + (changes.length === 1 ? " selected change." : " selected changes.") + " Review your draft before confirming the record.");
      }} />}
    </details>
  );
}
