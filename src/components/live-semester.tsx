"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AdvisorDegree } from "./workspace/advisor-degree";
import { useReviewedRecord } from "./workspace/use-reviewed-record";
import { CunyMeetings } from "./cuny-meetings";
import type { CunySection } from "@/lib/cuny/types";
import {
  PLAN_CHANGE,
  PLAN_KEY,
  readSavedSections,
  type SavedSection,
} from "@/lib/cuny/saved";
import { meetingsConflict } from "@/lib/schedule/conflicts";
import { blocksKey, readBlocks, weeklyConflict } from "@/lib/finder/plan";

export function LiveSemester() {
  const reviewed = useReviewedRecord();
  const [selected, setSelected] = useState<SavedSection[]>([]);
  const [sections, setSections] = useState<CunySection[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const [weeklyIssues, setWeeklyIssues] = useState<string[]>([]);

  const loadId = useRef(0);
  const refresh = useCallback(async () => {
    const id = ++loadId.current;
    setLoading(true);
    const snapshot = await loadSemester();
    if (loadId.current !== id) return;
    setSelected(snapshot.selected);
    setSections(snapshot.sections);
    setErrors(snapshot.errors);
    setWeeklyIssues(snapshot.weeklyIssues);
    setMessage(snapshot.message);
    setLoading(false);
  }, []);
  useEffect(() => {
    let cancelled = false;
    const id = ++loadId.current;
    void loadSemester().then((snapshot) => {
      if (cancelled || loadId.current !== id) return;
      setSelected(snapshot.selected);
      setSections(snapshot.sections);
      setErrors(snapshot.errors);
      setWeeklyIssues(snapshot.weeklyIssues);
      setMessage(snapshot.message);
      setLoading(false);
    });
    const onStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === PLAN_KEY || event.key.startsWith(blocksKey(""))) void refresh();
    };
    const reload = () => { void refresh(); };
    window.addEventListener("storage", onStorage);
    window.addEventListener(PLAN_CHANGE, reload);
    return () => {
      cancelled = true;
      window.removeEventListener("storage", onStorage);
      window.removeEventListener(PLAN_CHANGE, reload);
    };
  }, [refresh]);

  function remove(classNumber: string, collegeId: string, termId: string) {
    try {
      const next = readSavedSections(localStorage.getItem(PLAN_KEY)).filter(
        (s) =>
          !(
            s.classNumber === classNumber &&
            s.collegeId === collegeId &&
            s.termId === termId
          ),
      );
      localStorage.setItem(PLAN_KEY, JSON.stringify(next));
      setSelected(next);
      setSections(
        sections.filter(
          (s) =>
            !(
              s.classNumber === classNumber &&
              s.collegeId === collegeId &&
              s.termId === termId
            ),
        ),
      );
      setErrors([]);
      setMessage(
        "Class removed. Remaining recorded meetings have been rechecked.",
      );
      window.dispatchEvent(new Event(PLAN_CHANGE));
    } catch {
      setMessage("The browser could not update your saved list.");
    }
  }
  const conflicts = [...weeklyIssues];
  for (let i = 0; i < sections.length; i++) {
    const a = sections[i];
    if (
      a.meetings.some((meeting, index) =>
        a.meetings
          .slice(index + 1)
          .some((other) => meetingsConflict(meeting, other) === true),
      )
    )
      conflicts.push(
        `${a.courseCode} class ${a.classNumber} has overlapping recorded meetings.`,
      );
    for (let j = i + 1; j < sections.length; j++) {
      const b = sections[j];
      if (
        a.termId === b.termId &&
        a.meetings.some((meeting) =>
          b.meetings.some((other) => meetingsConflict(meeting, other) === true),
        )
      )
        conflicts.push(
          `${a.courseCode} class ${a.classNumber} overlaps ${b.courseCode} class ${b.classNumber}.`,
        );
      if (
        a.termId === b.termId &&
        a.collegeId === b.collegeId &&
        a.courseCode === b.courseCode
      )
        conflicts.push(
          `You selected multiple sections of ${a.courseCode}. Confirm whether they are alternatives or required linked components.`,
        );
    }
  }

  return (
    <main id="main" className="container planner">
      <header className="page-head"><p className="eyebrow">Advisor review</p>
        <h1>Saved semester</h1>
        <p>Review your selected sections against current CUNY listings. Print your schedule and reviewed degree path for an advisor.</p>
      </header>
      <div className="toolbar no-print">
        <Link className="button" href="/finder">
          Find a course
        </Link>
        <button
          className="secondary"
          onClick={() => void refresh()}
          disabled={loading}
        >
          Recheck official listings
        </button>
        <button
          className="secondary"
          disabled={(!selected.length && !reviewed) || loading}
          onClick={() => window.print()}
        >
          Print advisor plan
        </button>
        <button
          className="secondary"
          onClick={() => {
            try {
              localStorage.removeItem(PLAN_KEY);
              loadId.current++;
              setLoading(false);
              setSelected([]);
              setSections([]);
              setErrors([]);
              setWeeklyIssues([]);
              setMessage("Saved class identifiers cleared from this browser.");
              window.dispatchEvent(new Event(PLAN_CHANGE));
            } catch {
              setMessage("Browser storage is unavailable.");
            }
          }}
        >
          Clear saved classes
        </button>
      </div>
      <p role="status" aria-live="polite">
        {loading ? "Checking your selected sections with CUNY..." : message}
      </p>
      {errors.map((error) => (
        <p key={error} role="alert" className="warning">
          {error}
        </p>
      ))}
      {reviewed && <AdvisorDegree record={reviewed} />}
      {!loading && !selected.length && !reviewed && <section className="panel">
        <h2>Start your advisor plan</h2><p>Add a host section in the course finder or review your academic record to see your proposed degree path here.</p>
        <Link className="text-link" href="/degree">Review my degree path</Link>
      </section>}
      {selected.length > 0 && (
        <section className="coverage">
          <h2>Schedule review</h2>
          <p>
            {selected.length} saved sections · {sections.length} verified
            listings. Confirm section credits with the host college.
          </p>
          {new Set(selected.map((s) => s.termId)).size > 1 && (
            <p className="warning">
              Your list includes different semesters. Review each term
              separately.
            </p>
          )}
          {conflicts.map((conflict) => (
            <p className="warning" key={conflict}>
              {conflict}
            </p>
          ))}
          {!conflicts.length && sections.length > 0 && (
            <p>
              The available meeting times pass the overlap check against your weekly commitments and other saved sections.
              Check any unpublished meetings, linked sections and travel time before registering.
            </p>
          )}
          <p className="notice">
            Review each course against your program, meeting location, and registration requirements.
          </p>
        </section>
      )}
      {sections.map((section) => (
        <article className="coverage plan-item" key={section.id}>
          <p className="eyebrow">
            {section.collegeName} · {section.termName}
          </p>
          <h2>
            {section.courseCode} · {section.title}
          </h2>
          <p>
            Class {section.classNumber} · {section.sectionCode} ·{" "}
            {section.delivery} · Seat observation: {section.seatStatus}
          </p>
          {section.seatStatus !== "open" && (
            <p className="warning">A seat is not confirmed for this section.</p>
          )}
          <CunyMeetings section={section} />
          {selected.filter(ref => ref.evidence && ref.collegeId === section.collegeId && ref.termId === section.termId && ref.classNumber === section.classNumber).map(ref =>
            <p className="advisor-evidence" key={ref.classNumber}>Saved from the search for <strong>{ref.evidence!.homeCode}</strong> at {ref.evidence!.homeCollege}. Review the full combination and any conditions in the <a href={`https://explorer.cuny.edu/receiving-course/${ref.evidence!.receivingId}`}>published transfer rule</a>.</p>
          )}
          <p>
            Instructor(s): {section.instructors.join("; ") || "Not supplied"}
          </p>
          {section.uncertainties.map((question) => (
            <p className="muted" key={question}>
              {question}
            </p>
          ))}
          <p className="muted">
            Source:{" "}
            <a
              href="https://globalsearch.cuny.edu/CFGlobalSearchTool/search.jsp"
              target="_blank"
              rel="noreferrer"
            >
              CUNY Global Search
            </a>
            . Checked{" "}
            {new Date(section.checkedAt).toLocaleString("en-US", {
              timeZone: "America/New_York",
            })}
            . All meeting times use America/New_York.
          </p>
          <button
            className="secondary no-print"
            onClick={() =>
              remove(section.classNumber, section.collegeId, section.termId)
            }
          >
            Remove class {section.classNumber}
          </button>
        </article>
      ))}
      {selected
        .filter(
          (reference) =>
            !sections.some(
              (s) =>
                s.collegeId === reference.collegeId &&
                s.termId === reference.termId &&
                s.classNumber === reference.classNumber,
            ),
        )
        .map((reference) => (
          <p
            key={`${reference.collegeId}-${reference.termId}-${reference.classNumber}`}
            className="notice"
          >
            Unverified saved class {reference.classNumber}{" "}
            <button
              className="secondary no-print"
              onClick={() =>
                remove(
                  reference.classNumber,
                  reference.collegeId,
                  reference.termId,
                )
              }
            >
              Remove saved identifier
            </button>
          </p>
        ))}
      <section className="coverage">
        <h2>Before registering at another CUNY college</h2>
        <p>
          Check the host-to-home transfer direction in{" "}
          <a href="https://explorer.cuny.edu/" target="_blank" rel="noreferrer">
            CUNY Transfer Explorer
          </a>{" "}
          and review{" "}
          <a
            href="https://www.cuny.edu/about/administration/offices/registrar/resources/epermit/"
            target="_blank"
            rel="noreferrer"
          >
            official ePermit guidance
          </a>
          . Registration is a separate step after college approval. <Link href="/epermit">Open the ePermit checklist</Link>.
        </p>
      </section>
    </main>
  );
}

async function loadSemester() {
  try {
    const selected = readSavedSections(localStorage.getItem(PLAN_KEY));
    const groups = [
      ...new Map(
        selected.map((s) => [`${s.collegeId}-${s.termId}-${s.subjectId}`, s]),
      ).values(),
    ];
    const responses = await Promise.allSettled(
      groups.map(async (group) => {
        const query = new URLSearchParams({
          college: group.collegeId,
          term: group.termId,
          subject: group.subjectId,
        });
        const response = await fetch(`/api/cuny/sections?${query}`, {
          cache: "no-store",
        });
        const data = await response.json();
        if (!response.ok || !Array.isArray(data.sections))
          throw new Error("Source unavailable");
        return data.sections as CunySection[];
      }),
    );
    const loaded = responses.flatMap((r) =>
      r.status === "fulfilled" ? r.value : [],
    );
    const sections = selected.flatMap((reference) =>
      loaded.filter(
        (s) =>
          s.collegeId === reference.collegeId &&
          s.termId === reference.termId &&
          s.classNumber === reference.classNumber,
      ),
    );
    const unresolved = selected.filter(
      (reference) =>
        !sections.some(
          (s) =>
            s.collegeId === reference.collegeId &&
            s.termId === reference.termId &&
            s.classNumber === reference.classNumber,
        ),
    );
    const weeklyIssues: string[] = [];
    for (const termId of new Set(sections.map(section => section.termId))) {
      const termSections = sections.filter(section => section.termId === termId);
      try {
        const blocks = readBlocks(localStorage.getItem(blocksKey(termId)));
        for (const section of termSections) {
          const reason = weeklyConflict(section, blocks);
          if (reason) weeklyIssues.push(`${section.courseCode} class ${section.classNumber} · ${reason}.`);
        }
      } catch {
        weeklyIssues.push(`Weekly commitments for ${termSections[0].termName} could not be checked.`);
      }
    }
    return {
      selected,
      sections,
      weeklyIssues,
      errors: unresolved.map(
        (s) =>
          `Class ${s.classNumber} is still saved. Confirm current availability with the host college.`,
      ),
      message: selected.length
        ? "Saved class identifiers rechecked against current CUNY results. Source observations may be cached for up to two minutes."
        : "No classes selected yet. Use the course finder to start your semester.",
    };
  } catch {
    return {
      selected: [],
      sections: [],
      weeklyIssues: [],
      errors: [
        "The saved class list could not be read. Clear it and start again.",
      ],
      message: "",
    };
  }
}
