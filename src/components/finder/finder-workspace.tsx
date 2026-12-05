"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { readInput, readPreferences, validInput } from "@/lib/finder/location";
import { readBlocks, blocksKey } from "@/lib/finder/plan";
import { CLASS_SOURCE, TRANSFER_SOURCE, type FinderDirectory, type FinderResponse } from "@/lib/finder/types";
import { FinderResults } from "./finder-results";
import { emptyContext, updateUrl, useFinderContext, useFinderUrl, useSource, useStoredItem } from "./use-finder";
import { WeeklySchedule } from "./weekly-schedule";
import styles from "./finder.module.css";

function EmptyContext({ url }: { url: string }) {
  useFinderContext(emptyContext, url);
  return null;
}

function CourseChoices({ result }: { result: Exclude<FinderResponse, { kind: "mapped" }> }) {
  const [choice, setChoice] = useState("");
  const subjects = result.kind === "subjects";
  const choices = subjects ? result.subjects : result.courses;
  return (
    <section className={`panel ${styles.choice}`} aria-labelledby="finder-choice">
      <h2 id="finder-choice">{subjects ? "Choose a home subject" : "Choose a home course"}</h2>
      <p>{result.message}</p>
      {choices.length ? <form className={styles.choiceForm} onSubmit={(event) => {
        event.preventDefault();
        if (result.kind === "subjects") updateUrl({ subject: choice, course: "", edit: "" }, true);
        else {
          const course = result.courses.find((c) => c.id === choice);
          if (course) updateUrl({ q: course.code, course: course.id, subject: result.subject.id, edit: "" }, true);
        }
      }}>
        <label>{subjects ? "Official subject" : "Official course"}
          <select required value={choice} onChange={(event) => setChoice(event.target.value)}>
            <option value="">Choose {subjects ? "a subject" : "a course"}</option>
            {choices.map((item) => <option key={item.id} value={item.id}>
              {"code" in item ? `${item.code} · ${item.title}` : `${item.id} · ${item.name}`}
            </option>)}
          </select>
        </label>
        <button type="submit">{subjects ? "Search subject" : "Find host sections"}</button>
      </form> : <p>No active, recently offered courses were returned. Try another home subject.</p>}
    </section>
  );
}

export function FinderWorkspace() {
  const url = useFinderUrl();
  const params = new URLSearchParams(url);
  const input = readInput(params);
  const preferences = readPreferences(params);
  const directory = useSource<FinderDirectory>("/api/finder/directory");
  const listedCollege = directory.data?.colleges.some((college) => college.id === input.college);
  const listedTerm = directory.data?.terms.some((term) => term.id === input.term);
  const requested = params.get("edit") !== "1" && !!(input.college && input.term && input.q.trim());
  const path = requested ? `/api/finder?${new URLSearchParams({ ...input })}` : "";
  const search = useSource<FinderResponse>(path);
  const rawBlocks = useStoredItem(blocksKey(input.term));
  const schedule = useMemo(() => {
    try { return { blocks: readBlocks(rawBlocks), error: false }; }
    catch { return { blocks: [], error: true }; }
  }, [rawBlocks]);
  function edit(field: string, value: string) {
    updateUrl({ [field]: value, edit: "1", subject: "", course: "" });
  }
  return (
    <div className={styles.workspace}>
      <section className={`panel ${styles.searchPanel}`} aria-label="Search for a home course">
        <form onSubmit={(event) => {
          event.preventDefault();
          if (params.get("edit") !== "1" && requested) search.retry();
          updateUrl({ q: input.q.trim(), edit: "" }, true);
        }}>
          <div className={styles.searchFields}>
            <label>Home college
              <select name="college" value={listedCollege ? input.college : ""} required disabled={!directory.data} onChange={(e) => edit("college", e.target.value)}>
                <option value="">{directory.data ? "Choose a college" : "College directory"}</option>
                {directory.data?.colleges.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </label>
            <label>Home course code or title
              <input name="q" type="search" maxLength={96} required value={input.q} placeholder="e.g. CSC 10000"
                onChange={(e) => edit("q", e.target.value)} />
            </label>
            <label>Semester
              <select name="term" value={listedTerm ? input.term : ""} required disabled={!directory.data} onChange={(e) => edit("term", e.target.value)}>
                <option value="">{directory.data ? "Choose a semester" : "Semester directory"}</option>
                {directory.data?.terms.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </label>
            <button className="button" type="submit" disabled={!validInput(input) || !listedCollege || !listedTerm}>
              <Search size={17} aria-hidden="true" /> Find sections
            </button>
          </div>
        </form>
        {!directory.data && (directory.error
          ? <p role="alert" className="warning">{directory.error} <button className="secondary" onClick={directory.retry}>Retry directory</button></p>
          : <p role="status" className="muted">Loading CUNY colleges and semesters…</p>)}
        <div className={styles.filters} role="group" aria-label="Section preferences">
          <label>Instruction format
            <select value={preferences.format} onChange={(e) => updateUrl({ format: e.target.value })}>
              <option value="">Any format</option><option value="online">Online</option>
              <option value="hybrid">Hybrid</option><option value="in-person">In person</option>
            </select>
          </label>
          <label className={styles.check}><input type="checkbox" checked={preferences.evening}
            onChange={(e) => updateUrl({ evening: e.target.checked ? "1" : "" })} />Evenings only · 5 p.m. or later</label>
          <label className={styles.check}><input type="checkbox" checked={preferences.stepFree}
            onChange={(e) => updateUrl({ stepFree: e.target.checked ? "1" : "" })} />Require confirmed step-free access</label>
        </div>
        <WeeklySchedule key={input.term} college={listedCollege ? input.college : ""} term={listedTerm ? input.term : ""} {...schedule} />
      </section>
      {search.data?.kind === "mapped" ? (
        <FinderResults key={path} data={search.data} preferences={preferences} schedule={schedule} url={url} />
      ) : <>
        <EmptyContext url={url} />
        {search.data ? <CourseChoices key={path} result={search.data} /> : search.error ? (
          <div role="alert" className={styles.feedback}><p>{search.error}</p><button className="secondary" onClick={search.retry}>Retry search</button></div>
        ) : requested ? <p role="status" className={styles.feedback}>Checking incoming transfer rules for {input.q}…</p> : (
          <p className="notice">Search a home course to see its incoming transfer rules and the host sections listed for your semester.</p>
        )}
      </>}
      <p className={`muted ${styles.sourceLinks}`}>Official sources
        <a href={TRANSFER_SOURCE}>CUNY Transfer Explorer</a><a href={CLASS_SOURCE}>CUNY Global Search</a>
      </p>
    </div>
  );
}
