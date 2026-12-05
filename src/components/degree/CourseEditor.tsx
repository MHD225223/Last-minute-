import { Trash2 } from "lucide-react";
import { electiveQuestion, MAX_EXCERPT, statusLabels, type DegreeStatus, type DraftCourse } from "@/lib/degree/record";

export function CourseEditor({ row, number, onChange, onRemove }: {
  row: DraftCourse; number: number; onChange: (row: DraftCourse) => void; onRemove: () => void;
}) {
  const { source } = row;
  const question = electiveQuestion(row);
  return (
    <fieldset className="degree-course-editor">
      <legend>Entry {number}</legend>
      <div className="degree-fields degree-course-fields">
        <label>Course code
          <input id={"degree-code-" + row.key} maxLength={22} autoComplete="off" spellCheck={false}
            required={row.status !== "unresolved"} value={row.code} onChange={(e) => onChange({ ...row, code: e.target.value })} />
        </label>
        <label>Credits
          <input type="number" min="0" max="99.99" step="0.01" placeholder="Unknown" value={row.credits ?? ""}
            onChange={(e) => onChange({ ...row, credits: e.target.value === "" ? null : e.target.valueAsNumber })} />
        </label>
        <label><span id={"degree-status-" + row.key}>Status</span>
          <select aria-labelledby={"degree-status-" + row.key} value={row.status} onChange={(e) => onChange({ ...row, status: e.target.value as DegreeStatus })}>
            {Object.entries(statusLabels).map(([status, label]) => <option key={status} value={status}>{label}</option>)}
          </select>
        </label>
        <label>Prerequisites
          <input maxLength={300} autoComplete="off" spellCheck={false} placeholder="Unknown"
            aria-describedby="degree-prereq-help" value={row.prerequisiteText}
            onChange={(e) => onChange({ ...row, prerequisiteText: e.target.value })} />
        </label>
      </div>
      <div className="degree-evidence-tools">
        {source.kind === "pdf" ? <p className="degree-evidence"><strong>PDF page {source.page}</strong> {source.snippet}</p> : (
          <details className="degree-source-edit">
            <summary>Manual source note{source.snippet || source.page ? " · added" : ""}</summary>
            <div className="degree-fields degree-source-fields">
              <label>Reference page
                <input type="number" min="1" max="9999" step="1" value={source.page ?? ""}
                  onChange={(e) => onChange({ ...row, source: { ...source, page: e.target.value === "" ? null : e.target.valueAsNumber } })} />
              </label>
              <label>Academic source note
                <input maxLength={MAX_EXCERPT} value={source.snippet} placeholder="Requirement or catalog excerpt"
                  onChange={(e) => onChange({ ...row, source: { ...source, snippet: e.target.value } })} />
              </label>
            </div>
          </details>
        )}
        <button type="button" className="degree-text-button degree-remove" onClick={onRemove} aria-label={"Remove entry " + number}>
          <Trash2 size={15} aria-hidden="true" /> Remove
        </button>
      </div>
      {question && <p className="degree-condition">{question}</p>}
    </fieldset>
  );
}
