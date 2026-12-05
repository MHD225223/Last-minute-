import { useState } from "react";
import { statusLabels, type DraftCourse } from "@/lib/degree/record";
import { canApplyAuditChange, type CourseSuggestion } from "@/lib/degree/requests";

function values(row: Pick<DraftCourse, "status" | "credits">) {
  return statusLabels[row.status] + " · " + (row.credits === null ? "Credits unknown" : row.credits + (row.credits === 1 ? " credit" : " credits"));
}

export function AuditSuggestionReview({ rows, suggestions, onApply }: {
  rows: DraftCourse[]; suggestions: CourseSuggestion[]; onApply: (selected: CourseSuggestion[]) => void;
}) {
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const currentByKey = new Map(rows.map((row) => [row.key, row]));
  const changes = suggestions.filter((s) => selected.has(s.row.key) && canApplyAuditChange(currentByKey.get(s.row.key), s));
  return (
    <section className="degree-audit-preview" aria-labelledby="degree-audit-preview-title">
      <h3 id="degree-audit-preview-title">Review AI suggestions</h3>
      <p>Select the changes you want to apply to your draft.</p>
      <ul>{suggestions.map((s) => {
        const current = currentByKey.get(s.row.key);
        const stale = current !== s.row;
        const editable = canApplyAuditChange(current, s);
        const uncertain = [!s.statusConfirmed && "status", !s.creditsConfirmed && "credits"].filter(Boolean).join(" or ");
        return <li key={s.row.key}>
          <strong>{s.row.code}</strong>
          <dl><div><dt>Current draft</dt><dd>{current ? values(current) : "Entry removed"}</dd></div>
            <div><dt>Suggested result</dt><dd>{values(s)}</dd></div></dl>
          {uncertain && <p className="degree-condition">AI could not confirm the {uncertain} from the selected excerpt.
            {!s.creditsConfirmed && s.row.credits !== null && " The suggested result keeps your entered credit value."}</p>}
          {stale ? <p className="muted">This entry changed after the request. Request a fresh suggestion to review your current entry.</p>
            : editable ? <label className="degree-check">
              <input type="checkbox" checked={selected.has(s.row.key)} onChange={(e) => {
                const next = new Set(selected);
                if (e.target.checked) next.add(s.row.key); else next.delete(s.row.key);
                setSelected(next);
              }} /> Select change for {s.row.code}
            </label> : <p className="muted">No change proposed for this entry.</p>}
        </li>;
      })}</ul>
      <button type="button" disabled={!changes.length} onClick={() => onApply(changes)}>Apply selected changes</button>
    </section>
  );
}
