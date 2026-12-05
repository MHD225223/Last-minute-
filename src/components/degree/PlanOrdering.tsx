import { useEffect, useRef, useState } from "react";
import { ListOrdered, Undo2 } from "lucide-react";
import { MAX_ORDER_COURSES, orderPriorities, requestDegreeOrder, schedulableCourses, type DegreeOrderPreview, type OrderPriority } from "@/lib/degree/order";
import { degreeTermLabel, type DegreeTerm } from "@/lib/degree/plan";
import type { ReviewedRecord } from "@/lib/degree/record";

export function PlanOrdering({ record, terms, onApply }: {
  record: ReviewedRecord; terms: DegreeTerm[]; onApply: (next: ReviewedRecord) => boolean;
}) {
  const [priority, setPriority] = useState<OrderPriority>("prerequisites");
  const [focus, setFocus] = useState("");
  const [preview, setPreview] = useState<DegreeOrderPreview | null>(null);
  const [undo, setUndo] = useState<ReviewedRecord | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => { pending.current?.abort(); pending.current = null; }, []);
  const eligible = schedulableCourses(terms);
  const selected = eligible.slice(0, MAX_ORDER_COURSES);
  if (!selected.length) return null;
  const focusedCode = selected.some((c) => c.code === focus) ? focus : "";

  async function request() {
    if (pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    const timeout = window.setTimeout(() => controller.abort(), 35_000);
    setBusy(true);
    setPreview(null);
    setMessage("Requesting an order and checking it against your reviewed record…");
    try {
      const result = await requestDegreeOrder(record, priority, focusedCode, controller.signal);
      if (pending.current !== controller || controller.signal.aborted) return;
      setPreview(result);
      setMessage("Preview ready. Review the semesters before applying this order.");
    } catch {
      if (pending.current === controller) setMessage("The AI service could not provide a usable order. You can retry or keep using your reviewed plan.");
    } finally {
      window.clearTimeout(timeout);
      if (pending.current === controller) { pending.current = null; setBusy(false); }
    }
  }
  function apply(next: ReviewedRecord, restoring: boolean) {
    const saved = onApply(next);
    setUndo(restoring ? null : record);
    setPreview(null);
    const action = restoring ? "Previous course order restored." : "Course order applied to your degree path and advisor plan.";
    setMessage(saved ? action : action + " Tab storage is unavailable, so this change lasts until reload.");
  }
  return (
    <details className="degree-ordering degree-no-print">
      <summary><ListOrdered size={18} aria-hidden="true" /> Arrange courses with AI</summary>
      <div className="degree-order-body">
        <p>Choose what to prioritize. Requesting an order shares the included course codes, credits, prerequisite codes, your credit limit, and your chosen priority with the AI service.</p>
        <details className="degree-order-included">
          <summary>{selected.length} {selected.length === 1 ? "course" : "courses"} included
            {eligible.length > selected.length ? " of " + eligible.length + " schedulable courses" : ""}</summary>
          {eligible.length > selected.length && <p>The request includes the first {MAX_ORDER_COURSES} courses in the current plan.</p>}
          <ul>{selected.map((c) => <li key={c.code}><strong>{c.code}</strong> · {c.credits} cr · Prerequisites {c.prerequisites === null ? "unchecked" : c.prerequisites.join(", ") || "confirmed none"}</li>)}</ul>
        </details>
        <fieldset className="degree-order-controls" disabled={busy}>
          <legend>Ordering priority</legend>
          {Object.entries(orderPriorities).map(([value, label]) => <label key={value}>
            <input type="radio" name="degree-order-priority" value={value} checked={priority === value}
              onChange={() => { setPriority(value as OrderPriority); setPreview(null); setMessage(""); }} /> {label}
          </label>)}
          {priority === "course" && <label className="degree-order-focus">
            <span id="degree-order-focus-label">Course to prioritize</span>
            <select aria-labelledby="degree-order-focus-label" value={focusedCode}
              onChange={(e) => { setFocus(e.target.value); setPreview(null); setMessage(""); }}>
              <option value="">Choose a reviewed course</option>
              {selected.map((c) => <option key={c.code}>{c.code}</option>)}
            </select>
          </label>}
        </fieldset>
        <button type="button" className="secondary" disabled={busy || (priority === "course" && !focusedCode)} onClick={() => void request()}>
          {busy ? "Requesting order…" : "Request AI course order"}
        </button>
        <p className="degree-feedback" role="status">{message}</p>
        {preview && <section className="degree-order-preview" aria-labelledby="degree-order-preview-heading">
          <h3 id="degree-order-preview-heading">Semester preview</h3>
          <p className="muted">Suggested by {preview.provider} · {orderPriorities[priority]}. Dates and loads use your reviewed planning preferences.</p>
          <ol>{preview.plan.terms.map((term, i) => <li key={i}>
            <strong>{degreeTermLabel(record.profile.term, i)}</strong> · {term.credits} cr
            <ul>{term.courses.map(({ course, conditions }) => <li key={course.code}>{course.code}
              {conditions.length > 0 && <span className="degree-condition"> · {conditions.join(" ")}</span>}</li>)}</ul>
          </li>)}</ol>
          <button type="button" onClick={() => apply(preview.record, false)}>Apply course order</button>
        </section>}
        {undo && <button type="button" className="degree-text-button" disabled={busy} onClick={() => apply(undo, true)}>
          <Undo2 size={15} aria-hidden="true" /> Undo course order
        </button>}
      </div>
    </details>
  );
}
