"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { normalizeCode } from "@/lib/degree/record";
import { blocksKey, readBlocks, validBlock, type WorkBlock } from "@/lib/finder/plan";
import { LOCAL_CHANGE } from "./use-finder";
import styles from "./finder.module.css";

const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function blockId(block: WorkBlock) {
  return [block.weekday, block.start, block.end, block.kind ?? "work", block.courseCode ?? ""].join("|");
}

export function WeeklySchedule({ college, term, blocks, error }: {
  college: string; term: string; blocks: WorkBlock[]; error: boolean;
}) {
  const [kind, setKind] = useState<"class" | "work">("class");
  const [message, setMessage] = useState("");
  function write(change: (current: WorkBlock[]) => WorkBlock[], success: string) {
    try {
      const key = blocksKey(term);
      const next = change(readBlocks(localStorage.getItem(key)));
      localStorage.setItem(key, JSON.stringify(next));
      window.dispatchEvent(new Event(LOCAL_CHANGE));
      setMessage(success);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "This browser could not save your weekly schedule.");
    }
  }
  function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const enteredCode = kind === "class" ? String(data.get("courseCode") ?? "").trim() : "";
    const courseCode = enteredCode ? normalizeCode(enteredCode) : null;
    if (enteredCode && !courseCode) return setMessage("Enter a course code such as CSC 211, or leave the course code blank.");
    const block: WorkBlock = {
      kind, weekday: Number(data.get("day")), start: String(data.get("start")), end: String(data.get("end")),
      ...(courseCode && { courseCode }),
    };
    if (!validBlock(block)) return setMessage("Choose an end time later than the start time.");
    write((current) => {
      if (current.some((b) => blockId(b) === blockId(block)))
        throw new Error("This weekly entry is already saved.");
      if (current.length >= 32) throw new Error("Your weekly schedule holds 32 entries. Remove one to add another.");
      return [...current, block].sort((a, b) => a.weekday - b.weekday || a.start.localeCompare(b.start));
    }, kind === "class" ? "Class time added." : "Work hours added.");
  }
  return (
    <details className={styles.blocks}>
      <summary>My weekly schedule{blocks.length > 0 ? ` (${blocks.length})` : ""}</summary>
      {!term ? <p className="muted">Choose a semester to enter existing class times and work hours.</p> : <>
        <p className="muted">Enter times that repeat each week this semester. The finder checks every listed meeting against these hours in New York time.</p>
        {error && <p className="warning" role="alert">Your weekly schedule could not be read. Schedule fit needs confirmation.</p>}
        <form onSubmit={add}>
          <fieldset className={styles.blockKind}>
            <legend>Add recurring time</legend>
            <label className={styles.check}><input type="radio" name="kind" value="class" checked={kind === "class"}
              onChange={() => { setKind("class"); setMessage(""); }} />Existing class</label>
            <label className={styles.check}><input type="radio" name="kind" value="work" checked={kind === "work"}
              onChange={() => { setKind("work"); setMessage(""); }} />Work hours</label>
          </fieldset>
          <div className={styles.blockForm}>
            {kind === "class" && <label className={styles.blockCode}>Course code (optional)
              <input type="text" name="courseCode" maxLength={32} autoComplete="off" spellCheck={false} placeholder="e.g. CSC 211" />
            </label>}
            <label>Day<select name="day" defaultValue="1">{days.map((day, i) => <option key={day} value={i}>{day}</option>)}</select></label>
            <label>From<input type="time" name="start" required defaultValue="09:00" /></label>
            <label>Until<input type="time" name="end" required defaultValue="17:00" /></label>
            <button type="submit" className="secondary" disabled={error}>{kind === "class" ? "Add class time" : "Add work hours"}</button>
          </div>
        </form>
        {blocks.length > 0 && <ul className={styles.blockList} aria-label="Saved weekly times">{blocks.map((b) => {
          const label = b.kind === "class" ? ["Existing class", b.courseCode].filter(Boolean).join(" · ") : "Work hours";
          return <li key={blockId(b)}>
            <span><strong>{label}</strong> · {days[b.weekday]} · {b.start}–{b.end}</span>
            <button type="button" className="secondary" aria-label={`Remove ${label}, ${days[b.weekday]} ${b.start} to ${b.end}`}
              onClick={() => write((current) => current.filter((item) => blockId(item) !== blockId(b)), "Weekly entry removed.")}>
              Remove
            </button>
          </li>;
        })}</ul>}
      </>}
      <p role="status" className="muted">{message}</p>
      <Link className={styles.listingLink} prefetch={false} href={{
        pathname: "/search", query: { ...(college && { college }), ...(term && { term }) },
      }}>Add a section from the CUNY class listings</Link>
    </details>
  );
}
