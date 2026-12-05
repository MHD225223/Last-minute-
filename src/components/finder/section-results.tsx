"use client";

import Link from "next/link";
import { useState } from "react";
import { CunyMeetings } from "@/components/cuny-meetings";
import type { SavedSection } from "@/lib/cuny/saved";
import { mobilityHref } from "@/lib/finder/location";
import { sameSelection } from "@/lib/finder/plan";
import { type RankedRow } from "@/lib/finder/rank";
import { checkedTime } from "@/lib/finder/sections";
import { CLASS_SOURCE, homeAward, type Mapping, type RouteEstimate } from "@/lib/finder/types";
import styles from "./finder.module.css";

export function RuleDetails({ mapping }: { mapping: Mapping }) {
  const { host, home } = mapping;
  return (
    <div className={styles.rule}>
      <p><strong>Take at {host.collegeName}</strong> · {host.courseCodes.join(" + ")}</p>
      {host.courseCodes.length > 1 && <p className="warning">All courses in this host combination are required.</p>}
      {host.details.map((detail, i) => <p key={i} className="muted">{detail}</p>)}
      {!host.details.some((detail) => /^credits/i.test(detail)) && <p className="muted">Host credits unpublished in this rule.</p>}
      <p><strong>Credit at {home[0].collegeName}</strong> · {homeAward(mapping)}</p>
      {home.flatMap((card, i) => card.details.map((detail, j) =>
        <p key={`${i}-${j}`} className="muted">{home.length > 1 && `${card.courseCodes.join(" + ")} · `}{detail}</p>))}
      {home.filter((card) => !card.details.some((detail) => /^credits/i.test(detail))).map((card, i) =>
        <p className="muted" key={i}>Credits unpublished for {card.courseCodes.join(" + ")}.</p>)}
    </div>
  );
}

function travelText(route: RouteEstimate | null) {
  if (!route) return "Travel time unknown";
  return [
    `${route.minutes} min`,
    route.walkingMeters === null ? "Walking distance unknown" : `${route.walkingMeters} m walking`,
    route.transfers === null ? "Transfers unknown" : `${route.transfers} transfer${route.transfers === 1 ? "" : "s"}`,
  ].join(" · ");
}

function MobilityLink({ college, finderQuery }: { college: string; finderQuery: string }) {
  return <Link prefetch={false} href={mobilityHref(college, finderQuery)}>Travel and access</Link>;
}

export function referenceFor({ section, subject }: RankedRow): SavedSection {
  return { collegeId: section.collegeId, termId: section.termId, classNumber: section.classNumber, subjectId: subject };
}

interface RowActions {
  selected: SavedSection[];
  compared: string[];
  canSave: boolean;
  onCompare: (id: string) => void;
  onSave: (row: RankedRow) => void;
}

export function SectionGroup({ title, rows, evidenceUrl, finderQuery, actions }: {
  title: string; rows: RankedRow[]; evidenceUrl: string; finderQuery: string; actions: RowActions;
}) {
  const [limit, setLimit] = useState(8);
  if (!rows.length) return null;
  return (
    <section className={styles.group} aria-label={title}>
      <h3>{title} <span className={styles.count}>{rows.length}</span></h3>
      {rows.slice(0, limit).map((row) => {
        const { section, mappings, route } = row;
        const saved = actions.selected.some((item) => sameSelection(item, referenceFor(row)));
        const compared = actions.compared.includes(section.id);
        return (
          <article key={section.id} className={styles.sectionRow}>
            <div className={styles.rowHeading}>
              <div><p className={styles.college}>{section.collegeName}</p><h4>{section.courseCode} · {section.title}</h4></div>
              <span className={styles.seats}>Seats · {section.seatStatus}</span>
            </div>
            <p className={styles.meta}>Class {section.classNumber} · {section.sectionCode} · {section.delivery}</p>
            {section.meetingText.length ? <CunyMeetings section={section} /> : <p>Meeting times unpublished.</p>}
            <p className={styles.why}><strong>Why this option</strong> {row.why}</p>
            {row.reasons.length > 0 && <ul className={styles.questions}>{row.reasons.map((reason) => <li key={reason}>{reason}</li>)}</ul>}
            <div className={styles.rowLinks}>
              <span>{travelText(route)}{route && <> · Checked {checkedTime(route.checkedAt)}</>}</span>
              <MobilityLink college={section.collegeId} finderQuery={finderQuery} />
            </div>
            <details className={styles.ruleDetails}>
              <summary>Transfer credit and conditions</summary>
              {mappings.map((mapping) => <RuleDetails key={mapping.id} mapping={mapping} />)}
              <a href={evidenceUrl}>View the incoming rule in Transfer Explorer</a>
            </details>
            <div className={styles.rowFooter}>
              <p className="muted">Checked <time dateTime={section.checkedAt}>{checkedTime(section.checkedAt)}</time>
                {" · "}<a href={CLASS_SOURCE}>CUNY Global Search</a>
              </p>
              <div className={styles.actions}>
                <label className={styles.check}><input type="checkbox" checked={compared}
                  disabled={!compared && actions.compared.length >= 3}
                  aria-label={`Compare ${section.courseCode}, class ${section.classNumber}, at ${section.collegeName}`}
                  onChange={() => actions.onCompare(section.id)} />Compare</label>
                <button className="secondary" disabled={saved || !actions.canSave} onClick={() => actions.onSave(row)}
                  aria-label={`${saved ? "Saved" : "Save"} ${section.courseCode}, class ${section.classNumber}`}>
                  {saved ? "Saved to semester" : "Save section"}
                </button>
              </div>
            </div>
          </article>
        );
      })}
      {rows.length > limit && <button className="secondary" onClick={() => setLimit((n) => n + 8)}>Show more sections</button>}
    </section>
  );
}

export function Comparison({ rows, finderQuery, clear }: { rows: RankedRow[]; finderQuery: string; clear: () => void }) {
  if (!rows.length) return null;
  const fields: Array<[string, (row: RankedRow) => React.ReactNode]> = [
    ["Host college", (r) => r.section.collegeName],
    ["Meetings", (r) => r.section.meetingText.length ? <CunyMeetings section={r.section} /> : "Meeting times unpublished"],
    ["Format", (r) => r.section.delivery],
    ["Seats", (r) => r.section.seatStatus],
    ["Transfer award and credits", (r) => r.mappings.map((m) => <RuleDetails mapping={m} key={m.id} />)],
    ["Saved trip to college", (r) => <>{travelText(r.route)}{r.route && ` · Checked ${checkedTime(r.route.checkedAt)}`}</>],
    ["Step-free access", (r) => <>Journey and classroom access unconfirmed. <MobilityLink college={r.section.collegeId} finderQuery={finderQuery} /></>],
    ["Why this option", (r) => r.why],
    ["Questions", (r) => r.reasons.join(" ") || "Confirm enrollment requirements and degree applicability."],
    ["Section checked", (r) => <><time dateTime={r.section.checkedAt}>{checkedTime(r.section.checkedAt)}</time> · <a href={CLASS_SOURCE}>Global Search</a></>],
  ];
  return (
    <section className={styles.comparison} aria-labelledby="finder-comparison">
      <div className={styles.rowHeading}><h3 id="finder-comparison">Section comparison</h3>
        <button className="secondary" onClick={clear}>Clear comparison</button></div>
      <div className="table-scroll" role="region" aria-label="Section comparison table" tabIndex={0}>
        <table><caption>{rows.length} of 3 sections selected · {rows[0].section.termName}</caption>
          <thead><tr><th scope="col">Detail</th>{rows.map(({ section }) => <th key={section.id} scope="col">
            {section.courseCode} · {section.classNumber}<br />{section.collegeName}
          </th>)}</tr></thead>
          <tbody>{fields.map(([label, render]) => <tr key={label}><th scope="row">{label}</th>
            {rows.map((row) => <td key={row.section.id}>{render(row)}</td>)}</tr>)}</tbody>
        </table>
      </div>
    </section>
  );
}
