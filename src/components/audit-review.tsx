"use client";

import { useState } from "react";
import Link from "next/link";
import audit from "../../data/fixtures/demo/audit.json";

type Category = "completed" | "transfer" | "in-progress" | "unfinished" | "unresolved";

interface AuditItem {
  id: string;
  category: Category;
  code: string;
  title: string;
  credits: number | null;
  grade: string | null;
  term: string | null;
  requirement: string;
  source: { page: number; text: string };
}

const items = audit.items as AuditItem[];

const categoryLabel: Record<Category, string> = {
  completed: "Completed",
  transfer: "Accepted transfer credit",
  "in-progress": "In progress",
  unfinished: "Unfinished requirement",
  unresolved: "Unresolved (needs your decision)",
};
const groupOrder: Category[] = [
  "completed",
  "transfer",
  "in-progress",
  "unfinished",
  "unresolved",
];

export function AuditReview() {
  const [category, setCategory] = useState<Record<string, Category>>(
    Object.fromEntries(items.map((i) => [i.id, i.category])),
  );
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [confirmed, setConfirmed] = useState(false);

  const remaining = items.filter((i) => !checked[i.id]).length;
  const counts = groupOrder.map((c) => ({
    category: c,
    items: items.filter((i) => category[i.id] === c),
  }));

  function change(id: string, value: Category) {
    setCategory({ ...category, [id]: value });
    setChecked({ ...checked, [id]: false });
    setConfirmed(false);
  }

  return (
    <main id="main" className="container">
      <p className="eyebrow">REVIEW MY AUDIT · DEMO DATA</p>
      <h1>Check each line against the source.</h1>
      <p className="intro">
        This is a fictional audit bundled with the prototype. Each extracted
        field sits beside the passage it came from. Nothing affects a plan
        until you confirm it.
      </p>
      <p className="notice">
        Uploads are not enabled. Personal audit upload needs private storage, a
        deletion path, and clear processing information first. A PDF with no
        readable text will offer manual entry instead.
      </p>

      <section aria-label="Audit summary" className="summary-grid">
        {counts.map((g) => (
          <div className="stat" key={g.category}>
            <span className="stat-number">{g.items.length}</span>
            <span>{categoryLabel[g.category]}</span>
          </div>
        ))}
      </section>

      <p id="audit-status" role="status" aria-live="polite" className="notice">
        {confirmed
          ? "Audit confirmed for this session. Unresolved items stay unresolved and are not counted toward any requirement."
          : `${remaining} of ${items.length} items still need your check.`}
      </p>

      {items.map((item) => {
        const value = category[item.id];
        return (
          <article
            className={`audit-row${value === "unresolved" ? " is-unresolved" : ""}`}
            key={item.id}
          >
            <div className="audit-extracted">
              <p className="muted">Extracted by the app · Page {item.source.page}</p>
              <h2>
                {item.code}{" "}
                <span className={`chip chip-${value}`}>{categoryLabel[value]}</span>
              </h2>
              <p>{item.title}</p>
              <dl className="facts">
                <div>
                  <dt>Requirement</dt>
                  <dd>{item.requirement}</dd>
                </div>
                <div>
                  <dt>Credits</dt>
                  <dd>{item.credits ?? "Unknown"}</dd>
                </div>
                <div>
                  <dt>Grade</dt>
                  <dd>{item.grade ?? "Unknown"}</dd>
                </div>
                <div>
                  <dt>Term</dt>
                  <dd>{item.term ?? "Unknown"}</dd>
                </div>
              </dl>
              <label>
                Status
                <select
                  value={value}
                  onChange={(e) => change(item.id, e.target.value as Category)}
                >
                  {groupOrder.map((c) => (
                    <option key={c} value={c}>
                      {categoryLabel[c]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="checkbox-label review-check">
                <input
                  type="checkbox"
                  checked={!!checked[item.id]}
                  onChange={(e) => {
                    setChecked({ ...checked, [item.id]: e.target.checked });
                    setConfirmed(false);
                  }}
                />
                {value === "unresolved"
                  ? "I checked this and am leaving it unresolved"
                  : "This matches the source"}
              </label>
            </div>
            <blockquote className="audit-source">
              <p className="muted">Source text · page {item.source.page}</p>
              <pre>{item.source.text}</pre>
            </blockquote>
          </article>
        );
      })}

      <div className="toolbar">
        <button
          type="button"
          disabled={remaining > 0}
          aria-describedby="audit-status"
          onClick={() => setConfirmed(true)}
        >
          Confirm reviewed audit
        </button>
        <Link className="button secondary-link" href="/plan">
          Go to My semester
        </Link>
      </div>
      <p className="muted">
        The semester planner currently uses its own sample record. Linking the
        reviewed audit to the planner is future work.
      </p>
    </main>
  );
}
