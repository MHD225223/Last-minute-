"use client";

import Link from "next/link";
import { useMemo, useState, useSyncExternalStore } from "react";
import { PLAN_KEY, readSavedSections } from "@/lib/cuny/saved";
import { getMobilitySummary } from "@/lib/mobility/summary";
import type { Preferences } from "@/lib/finder/location";
import { addSelection, type WorkBlock } from "@/lib/finder/plan";
import { finderContext, rankSections, type RankedRow } from "@/lib/finder/rank";
import { checkedTime, coverage, savedSchedule, sectionRows, subjectJobs } from "@/lib/finder/sections";
import { CLASS_SOURCE, HOST_BATCH, jobKey, type MappedCourse, type RouteEstimate } from "@/lib/finder/types";
import { Comparison, referenceFor, RuleDetails, SectionGroup } from "./section-results";
import { LOCAL_CHANGE, subscribeLocal, updateUrl, useFinderContext, useReports, useStoredItem } from "./use-finder";
import styles from "./finder.module.css";

const priorityLabels = { commute: "Shortest saved trip", walking: "Least walking", transfers: "Fewest transfers", college: "College name" };

function subscribeRoutes(update: () => void) {
  const unsubscribe = subscribeLocal(update);
  const timer = window.setInterval(update, 30_000);
  return () => { window.clearInterval(timer); unsubscribe(); };
}

function useRoutes(data: MappedCourse) {
  const colleges = useMemo(() => [...new Set(data.mappings.map((m) => m.host.collegeId))], [data]);
  const raw = useSyncExternalStore(subscribeRoutes, () => JSON.stringify(Object.fromEntries(colleges.map((college) => {
    try { return [college, getMobilitySummary(college)]; } catch { return [college, null]; }
  }))), () => "{}");
  return useMemo(() => JSON.parse(raw) as Record<string, RouteEstimate | null>, [raw]);
}

export function FinderResults({ data, preferences, schedule, url }: {
  data: MappedCourse; preferences: Preferences; schedule: { blocks: WorkBlock[]; error: boolean }; url: string;
}) {
  const [limit, setLimit] = useState(HOST_BATCH);
  const [compared, setCompared] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const rawPlan = useStoredItem(PLAN_KEY);
  const plan = useMemo(() => {
    try { return { selected: readSavedSections(rawPlan), error: false }; }
    catch { return { selected: [], error: true }; }
  }, [rawPlan]);
  const jobs = useMemo(() => subjectJobs(data, plan.selected, limit), [data, plan, limit]);
  const { reports, retry } = useReports(jobs.active);
  const routes = useRoutes(data);
  const saved = useMemo(() => savedSchedule(plan.selected, data.term.id, reports), [plan, data.term.id, reports]);
  const rows = useMemo(() => sectionRows(data, reports, routes), [data, reports, routes]);
  const { evening, stepFree, format, priority } = preferences;
  const ranked = useMemo(() => rankSections(rows, { evening, stepFree, format, priority }, {
    saved: saved.sections, blocks: schedule.blocks, unresolvedPlan: saved.missing.length > 0 || plan.error || schedule.error,
  }), [rows, saved, schedule, plan.error, evening, stepFree, format, priority]);
  const visible = useMemo(() => [...ranked.matches, ...ranked.uncertain], [ranked]);
  const context = useMemo(() => finderContext(data.course.code, visible), [data.course.code, visible]);
  useFinderContext(context, url);

  const active = new Set(jobs.active.map(jobKey));
  const pending = jobs.active.filter((job) => !reports[jobKey(job)]).length;
  const failed = jobs.active.filter((job) => reports[jobKey(job)]?.ok === false);
  const compareRows = visible.filter((row) => compared.includes(row.section.id));
  const visibleIds = compareRows.map((row) => row.section.id);
  const pendingPlan = saved.missing.some((s) => !reports[jobKey({ college: s.collegeId, term: s.termId, subject: s.subjectId })]);

  function save(row: RankedRow) {
    try {
      const current = localStorage.getItem(PLAN_KEY);
      if (current !== rawPlan) {
        window.dispatchEvent(new Event(LOCAL_CHANGE));
        return setMessage("Your saved schedule changed. Review the updated section checks before saving.");
      }
      localStorage.setItem(PLAN_KEY, JSON.stringify(addSelection(current, {
        ...referenceFor(row),
        evidence: { receivingId: data.course.id, homeCode: data.course.code, homeCollege: data.college.name },
      })));
      window.dispatchEvent(new Event(LOCAL_CHANGE));
      setMessage(`${row.section.courseCode}, class ${row.section.classNumber}, saved to My semester.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "This browser could not save your section.");
    }
  }
  const actions = {
    selected: plan.selected, canSave: !plan.error && !pendingPlan, compared: visibleIds,
    onCompare: (id: string) => setCompared(visibleIds.includes(id) ? visibleIds.filter((item) => item !== id) : [...visibleIds, id].slice(0, 3)),
    onSave: save,
  };
  return (
    <section className={styles.results} aria-labelledby="finder-results">
      <div className={styles.resultsHead}>
        <div><p className={styles.college}>{data.college.name} · {data.term.name}</p>
          <h2 id="finder-results">{data.course.code} · {data.course.title}</h2>
          <p className="muted"><a href={data.sourceUrl}>Incoming rules in Transfer Explorer</a>{" · "}
            Checked <time dateTime={data.checkedAt}>{checkedTime(data.checkedAt)}</time></p>
        </div>
        <label>Order sections by
          <select value={priority} onChange={(e) => updateUrl({ priority: e.target.value })}>
            {Object.entries(priorityLabels).map(([id, label]) => <option value={id} key={id}>{label}</option>)}
          </select>
        </label>
      </div>
      {!data.mappings.length ? <p className={styles.feedback}>Transfer Explorer returned no incoming rule from another college for this home course. Check with your transfer office.</p> : <>
        <details className={styles.coverage}>
          <summary>Transfer rules and host source checks ({data.mappings.length})</summary>
          {data.mappings.map((mapping) => <div className={styles.coverageItem} key={mapping.id}>
            <RuleDetails mapping={mapping} />
            {coverage(mapping, data.term.id, reports, active).map((line) => <p key={line} className="muted">{line}</p>)}
            <a href={CLASS_SOURCE}>Check sections in CUNY Global Search</a>
          </div>)}
        </details>
        <p className="muted">Transfer Explorer does not give effective dates for these rules. Confirm degree credit, prerequisites, linked sections and ePermit eligibility before registering.</p>
        <div className={styles.ranking}>
          <h3>How sections are ordered</h3>
          <p>Known conflicts, closed sections and mismatched formats or times are excluded. Open seats come first within each group.
            {priority === "college" ? " Colleges are ordered by name." : ` Next comes ${priorityLabels[priority].toLowerCase()}, using routes you selected. Missing estimates sort last.`}
            {" "}Ties use college name, course code and section ID. All meeting times are in New York time.</p>
        </div>
        <p className={styles.status} role="status">{ranked.matches.length} matching · {ranked.uncertain.length} need confirmation
          {pending > 0 && ` · Checking ${pending} host or saved subject${pending === 1 ? "" : "s"}…`}</p>
        {plan.error && <p role="alert" className="warning">The saved semester could not be read. Schedule fit needs confirmation.</p>}
        {saved.missing.length > 0 && !pendingPlan && <p className="warning">Unverified saved classes · {saved.missing.map((s) => `${s.collegeId} ${s.classNumber}`).join(", ")}.</p>}
        {failed.length > 0 && <div className={styles.feedback}>
          <p className="warning">Global Search could not return sections for these subjects.</p>
          <ul>{failed.map((job) => <li key={jobKey(job)}>{data.mappings.find((m) => m.host.collegeId === job.college)?.host.collegeName ?? job.college} · {job.subject}</li>)}</ul>
          <button className="secondary" onClick={retry}>Retry failed source checks</button>
        </div>}
        {jobs.total > limit && <button className="secondary" onClick={() => setLimit((value) => value + HOST_BATCH)}>
          Check {Math.min(HOST_BATCH, jobs.total - limit)} more host subjects ({jobs.total - limit} remaining)
        </button>}
        {ranked.excluded.size > 0 && <details className={styles.excluded}>
          <summary>Excluded sections ({[...ranked.excluded.values()].reduce((a, b) => a + b, 0)})</summary>
          <ul>{[...ranked.excluded].map(([reason, count]) => <li key={reason}>{reason} · {count}</li>)}</ul>
        </details>}
        {!visible.length && !pending && <p className={styles.feedback}>{rows.length
          ? "No listed sections pass your current filters and schedule checks."
          : "No mapped sections were found in the host subjects checked successfully so far."} Review the host source checks above.</p>}
        <Comparison rows={compareRows} finderQuery={url} clear={() => setCompared([])} />
        <SectionGroup title="Matches your filters" rows={ranked.matches} evidenceUrl={data.sourceUrl} finderQuery={url} actions={actions} />
        <SectionGroup title="Needs confirmation" rows={ranked.uncertain} evidenceUrl={data.sourceUrl} finderQuery={url} actions={actions} />
      </>}
      <div className={styles.actions}><Link className="button" href="/plan">Review my semester</Link>
        <p role="status" className="muted">{message}</p></div>
    </section>
  );
}
