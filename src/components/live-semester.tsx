"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { CunySection } from "@/lib/cuny/types";
import {
  PLAN_KEY,
  readSavedSections,
  type SavedSection,
} from "@/lib/cuny/saved";
import { meetingsConflict } from "@/lib/schedule/conflicts";

export function LiveSemester() {
  const [selected, setSelected] = useState<SavedSection[]>([]);
  const [sections, setSections] = useState<CunySection[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [errors, setErrors] = useState<string[]>([]);

  const loadId = useRef(0);
  async function refresh() {
    const id = ++loadId.current;
    setLoading(true);
    const snapshot = await loadSemester();
    if (loadId.current !== id) return;
    setSelected(snapshot.selected);
    setSections(snapshot.sections);
    setErrors(snapshot.errors);
    setMessage(snapshot.message);
    setLoading(false);
  }
  useEffect(() => {
    let cancelled = false;
    const id = ++loadId.current;
    void loadSemester().then((snapshot) => {
      if (cancelled || loadId.current !== id) return;
      setSelected(snapshot.selected);
      setSections(snapshot.sections);
      setErrors(snapshot.errors);
      setMessage(snapshot.message);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  function remove(classNumber: string, collegeId: string, termId: string) {
    try {
      const next = selected.filter(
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
      void refresh();
    } catch {
      setMessage("The browser could not update your saved list.");
    }
  }
  const conflicts: string[] = [];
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
      <p className="eyebrow">MY SEMESTER</p>
      <h1>Your courses. One clear view.</h1>
      <p className="intro">
        Your selected real CUNY sections, reloaded from the official source.
        Public class identifiers are saved on this browser; no transcript or
        personal audit is stored here.
      </p>
      <div className="toolbar no-print">
        <Link className="button" href="/search">
          Add real classes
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
          disabled={!sections.length || loading}
          onClick={() => window.print()}
        >
          Print / save PDF
        </button>
        <button
          className="secondary"
          onClick={() => {
            try {
              localStorage.removeItem(PLAN_KEY);
              setSelected([]);
              setSections([]);
              setErrors([]);
              setMessage("Saved class identifiers cleared from this browser.");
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
      {selected.length > 0 && (
        <section className="coverage">
          <h2>Schedule review</h2>
          <p>
            {selected.length} saved sections · {sections.length} verified
            listings. Credits have not been imported and are not totaled.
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
              No overlaps found among the recorded meeting times. This is a
              partial check: linked enrollment components, incomplete meetings,
              and travel buffers still need confirmation.
            </p>
          )}
          <p className="notice">
            Prerequisites, degree applicability, transfer equivalencies,
            building/transit access, and travel times have not yet been
            verified. Confirm these before registration.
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
          <ul className="meetings">
            {section.meetingText.map((meeting, index) => (
              <li key={index}>
                {meeting} · {section.dateText[index] ?? "Dates unknown"} ·{" "}
                {section.rooms[index] ?? "Room unknown"}
              </li>
            ))}
          </ul>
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
            className="no-print"
          >
            Unverified saved class {reference.classNumber}{" "}
            <button
              className="secondary"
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
          . An ePermit does not register you or guarantee a seat.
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
    return {
      selected,
      sections,
      errors: unresolved.map(
        (s) =>
          `Class ${s.classNumber} could not be verified for the saved college and term. It remains saved; do not assume it is available.`,
      ),
      message: selected.length
        ? "Saved class identifiers rechecked against current CUNY results. Source observations may be cached for up to two minutes."
        : "No classes selected yet. Find real classes to start your semester.",
    };
  } catch {
    return {
      selected: [],
      sections: [],
      errors: [
        "The saved class list could not be read. Clear it and start again.",
      ],
      message: "",
    };
  }
}
