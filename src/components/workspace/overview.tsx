"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Search, BookOpen, CalendarDays, ArrowRight, ChevronRight } from "lucide-react";
import { PLAN_CHANGE, PLAN_KEY, readSavedSections } from "@/lib/cuny/saved";
import { getDegreeOverview } from "@/lib/degree/overview";
import type { SourceChoice } from "@/lib/cuny/types";

type Directory = { colleges: SourceChoice[]; terms: SourceChoice[] };

export function QuickFinder() {
  const [directory, setDirectory] = useState<Directory | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/finder/directory", { signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw Error("Directory unavailable");
        const list: Directory = await response.json();
        if (!Array.isArray(list.colleges) || !Array.isArray(list.terms)) throw Error("Incomplete directory");
        setDirectory(list);
      })
      .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [attempt]);
  return <section className="dashboard-panel home-finder" aria-labelledby="quick-finder-heading">
    <div className="panel-title"><span className="tile-icon lilac"><Search size={20} aria-hidden="true" /></span><h2 id="quick-finder-heading">Find an equivalent course</h2></div>
    <p>See which other CUNY colleges offer a course you need.</p>
    <form action="/finder" className="quick-search">
      <label>Home college<select name="college" required defaultValue="" disabled={!directory}><option value="" disabled>{directory ? "Select college" : failed ? "Directory unavailable" : "Loading colleges…"}</option>{directory?.colleges.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      <label>Semester<select name="term" required defaultValue="" disabled={!directory}><option value="" disabled>Select term</option>{directory?.terms.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
      <label className="code-input">Home course<input name="q" required maxLength={90} placeholder="e.g. CSC 211" /></label>
      <button className="find-button" disabled={!directory} type="submit">Find classes <ArrowRight size={16} aria-hidden="true" /></button>
    </form>
    {failed && <p className="source-retry" role="status">The college directory could not be loaded. <button type="button" onClick={() => { setFailed(false); setAttempt(n => n + 1); }}>Try again</button> or <Link href="/finder">open the finder</Link>.</p>}
  </section>;
}

export function WorkspaceSummary() {
  const [degree, setDegree] = useState<ReturnType<typeof getDegreeOverview>>(null);
  const [count, setCount] = useState<number | null>(null);
  useEffect(() => {
    function refresh() {
      try { setDegree(getDegreeOverview()); } catch { setDegree(null); }
      try { setCount(readSavedSections(localStorage.getItem(PLAN_KEY)).length); } catch { setCount(null); }
    }
    refresh();
    const events = ["pageshow", "focus", "storage", "degreepath:record", PLAN_CHANGE];
    for (const event of events) window.addEventListener(event, refresh);
    return () => { for (const event of events) window.removeEventListener(event, refresh); };
  }, []);
  return <section className="dashboard-panel workspace-summary" aria-labelledby="workspace-summary">
    <h2 id="workspace-summary">Your workspace</h2>
    <Link href="/degree" className="summary-row"><span className="mini-icon"><BookOpen size={18} aria-hidden="true" /></span><span><strong>My degree path</strong><small>{degree ? degree.major || "Reviewed academic record" : "Start your academic record"}</small></span><ChevronRight size={16} aria-hidden="true" /></Link>
    <Link href="/plan" className="summary-row"><span className="mini-icon"><CalendarDays size={18} aria-hidden="true" /></span><span><strong>Saved semester</strong><small>{count === null ? "Review saved sections" : count === 0 ? "No classes selected yet" : `${count} selected ${count === 1 ? "class" : "classes"}`}</small></span><ChevronRight size={16} aria-hidden="true" /></Link>
    {degree?.remainingCredits != null && <p>{degree.remainingCredits} credits in reviewed remaining courses</p>}
  </section>;
}
