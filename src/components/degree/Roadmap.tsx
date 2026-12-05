"use client";

import { useState } from "react";
import { Check, GraduationCap, Hourglass } from "lucide-react";
import { degreeTermLabel, type DegreeTerm } from "@/lib/degree/plan";
import type { ReviewedRecord } from "@/lib/degree/record";

function credits(record: ReviewedRecord, statuses: string[]) {
  return record.courses.reduce((sum, c) => sum + (statuses.includes(c.status) && c.credits !== null ? Math.round(c.credits * 100) : 0), 0) / 100;
}

/** A subway-style map from completed work to graduation, built from the reviewed record and proposed terms. */
export function GradRoadmap({ record, terms, held }: { record: ReviewedRecord; terms: DegreeTerm[]; held: number }) {
  const done = credits(record, ["completed", "transfer"]);
  const now = credits(record, ["in-progress"]);
  const planned = terms.reduce((sum, t) => sum + Math.round(t.credits * 100), 0) / 100;
  const total = done + now + planned;
  const pct = total ? Math.round((done / total) * 100) : 0;
  const nowPct = total ? Math.round((now / total) * 100) : 0;
  const start = record.profile.term;
  const finish = terms.length ? degreeTermLabel(start, terms.length - 1) : "";
  const openItems = held + record.courses.filter((c) => c.status === "unresolved" && !c.code).length;
  const [style, setStyle] = useState<"line" | "stairs" | "ring">("line");
  const steps = terms.map((term, i) => ({
    term, i, cumulative: done + now + terms.slice(0, i + 1).reduce((sum, t) => sum + t.credits, 0),
  }));
  return (
    <section className="roadmap" aria-labelledby="roadmap-title">
      <div className="roadmap-head">
        <h3 id="roadmap-title">Your path to graduation</h3>
        <p>{finish ? <>Estimated finish: <strong>{finish}</strong></> : "Add needed courses to map your finish"}
          {openItems > 0 && <> · {openItems} open {openItems === 1 ? "item" : "items"} to confirm</>}</p>
        <div className="roadmap-toggle degree-no-print" role="group" aria-label="Map style">
          {(["line", "stairs", "ring"] as const).map((v) => <button key={v} type="button" aria-pressed={style === v} onClick={() => setStyle(v)}>{v[0].toUpperCase() + v.slice(1)}</button>)}
        </div>
      </div>
      {style === "stairs" && <ol className="roadmap-stairs">
        <li className="stair is-done" style={{ height: (total ? (done + now) / total : 0) * 100 + "%" }}>
          <span className="stair-label"><strong>Today</strong><small>{done + now} cr</small></span>
        </li>
        {steps.map(({ term, i, cumulative }) => <li key={i} className="stair" style={{ height: (cumulative / total) * 100 + "%" }}>
          <span className="stair-label"><strong>{degreeTermLabel(start, i)}</strong><small>+{term.credits} cr</small></span>
          <ul>{term.courses.map(({ course, conditions }) => <li key={course.code} className={conditions.length ? "is-conditional" : ""}>{course.code}</li>)}</ul>
        </li>)}
        <li className="stair is-goal"><span className="roadmap-dot"><GraduationCap size={20} aria-hidden="true" /></span><strong>Graduation</strong></li>
      </ol>}
      {style === "ring" && <div className="roadmap-ring-wrap">
        <div className="roadmap-ring" style={{ background: `conic-gradient(var(--degree-accent) 0 ${pct}%, color-mix(in srgb, var(--degree-accent) 40%, #fff) ${pct}% ${pct + nowPct}%, var(--degree-line) ${pct + nowPct}% 100%)` }}>
          <div><strong>{pct}%</strong><small>done</small><small>{finish && "Finish " + finish}</small></div>
        </div>
        <ol className="roadmap-cards">
          {terms.map((term, i) => <li key={i}>
            <span className="roadmap-dot">{i + 1}</span>
            <div><strong>{degreeTermLabel(start, i)}</strong><small>{term.credits} credits · {term.courses.map((c) => c.course.code).join(", ")}</small></div>
          </li>)}
          <li className="is-goal"><span className="roadmap-dot"><GraduationCap size={18} aria-hidden="true" /></span><div><strong>Graduation</strong><small>{record.profile.major || "Your degree"}</small></div></li>
        </ol>
      </div>}
      {style === "line" && <>
      <div className="roadmap-progress" role="img" aria-label={pct + "% of mapped credits completed, " + nowPct + "% in progress"}>
        <span className="roadmap-done" style={{ width: pct + "%" }} />
        <span className="roadmap-now" style={{ width: nowPct + "%" }} />
      </div>
      <p className="roadmap-legend"><span><i className="roadmap-done" />{done} cr done · {pct}%</span>
        {now > 0 && <span><i className="roadmap-now" />{now} cr in progress</span>}
        <span><i />{planned} cr planned</span></p>
      <ol className="roadmap-line">
        <li className="roadmap-stop is-done">
          <span className="roadmap-dot"><Check size={16} aria-hidden="true" /></span>
          <strong>Completed</strong><small>{done} credits</small>
        </li>
        {now > 0 && <li className="roadmap-stop is-now">
          <span className="roadmap-dot"><Hourglass size={15} aria-hidden="true" /></span>
          <strong>In progress</strong><small>{now} credits</small>
        </li>}
        {terms.map((term, i) => <li className="roadmap-stop" key={i}>
          <span className="roadmap-dot">{i + 1}</span>
          <strong>{degreeTermLabel(start, i)}</strong><small>{term.credits} credits</small>
          <ul>{term.courses.map(({ course, conditions }) => <li key={course.code} className={conditions.length ? "is-conditional" : ""}>{course.code}</li>)}</ul>
        </li>)}
        <li className="roadmap-stop is-goal">
          <span className="roadmap-dot"><GraduationCap size={18} aria-hidden="true" /></span>
          <strong>Graduation</strong><small>{record.profile.major || "Your degree"}</small>
        </li>
      </ol></>}
    </section>
  );
}
