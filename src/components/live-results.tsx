"use client";

import { useState } from "react";
import Link from "next/link";
import type { CunySection } from "@/lib/cuny/types";
import { PLAN_KEY, readSavedSections } from "@/lib/cuny/saved";
import { meetingsConflict } from "@/lib/schedule/conflicts";
import type { Meeting } from "@/lib/data/types";

export function LiveResults({
  sections,
  subjectId,
}: {
  sections: CunySection[];
  subjectId: string;
}) {
  const [query, setQuery] = useState("");
  const [openOnly, setOpenOnly] = useState(false);
  const [format, setFormat] = useState("");
  const [blocked, setBlocked] = useState<Meeting[]>([]);
  const [compared, setCompared] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const matching = sections.filter(
    (section) =>
      `${section.courseCode} ${section.title}`
        .toLowerCase()
        .includes(query.trim().toLowerCase()) &&
      (!openOnly || section.seatStatus === "open") &&
      (!format || section.delivery === format),
  );
  const excluded = matching.filter((section) =>
    section.meetings.some((m) =>
      blocked.some((b) => meetingsConflict(m, b) === true),
    ),
  );
  const visible = matching.filter((section) => !excluded.includes(section));
  const comparison = visible.filter((section) => compared.includes(section.id));

  function add(section: CunySection) {
    try {
      const stored = readSavedSections(localStorage.getItem(PLAN_KEY));
      if (
        stored.some(
          (s) =>
            s.collegeId === section.collegeId &&
            s.termId === section.termId &&
            s.classNumber === section.classNumber,
        )
      ) {
        setMessage("That class is already in your semester.");
        return;
      }
      if (stored.length >= 12) {
        setMessage(
          "Your saved list holds up to 12 sections. Remove one before adding another.",
        );
        return;
      }
      localStorage.setItem(
        PLAN_KEY,
        JSON.stringify([
          ...stored,
          {
            collegeId: section.collegeId,
            termId: section.termId,
            subjectId,
            classNumber: section.classNumber,
          },
        ]),
      );
      setMessage(
        `${section.courseCode}, class ${section.classNumber}, added to your semester. Only public course identifiers are saved on this browser.`,
      );
    } catch {
      setMessage(
        "Your browser could not save this selection. Open My semester to review or clear its saved list.",
      );
    }
  }

  return (
    <>
      <section
        className="planning-controls no-print"
        aria-label="Filter official results"
      >
        <div className="preference-fields">
          <label>
            Course code or title
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter these official results"
            />
          </label>
          <label>
            Instruction mode
            <select value={format} onChange={(e) => setFormat(e.target.value)}>
              <option value="">Any instruction mode</option>
              {[...new Set(sections.map((s) => s.delivery))]
                .sort()
                .map((value) => (
                  <option key={value}>{value}</option>
                ))}
            </select>
          </label>
        </div>
        <label className="checkbox-label review-check">
          <input
            type="checkbox"
            checked={openOnly}
            onChange={(e) => setOpenOnly(e.target.checked)}
          />
          Show only sections marked open when checked
        </label>
        <details>
          <summary>Exclude unavailable weekly times</summary>
          <form
            className="block-form"
            onSubmit={(e) => {
              e.preventDefault();
              const form = new FormData(e.currentTarget);
              const start = String(form.get("start"));
              const end = String(form.get("end"));
              if (start >= end) {
                setMessage("End time must be after start time.");
                return;
              }
              setBlocked([
                ...blocked,
                {
                  weekday: Number(form.get("day")),
                  start,
                  end,
                  startDate: "2000-01-01",
                  endDate: "2100-12-31",
                  kind: "lecture",
                },
              ]);
              setMessage(
                "Blocked time applied to all recorded meetings. Incomplete meeting details still need confirmation.",
              );
            }}
          >
            <label>
              Unavailable day
              <select name="day" defaultValue="1">
                {[
                  "Sunday",
                  "Monday",
                  "Tuesday",
                  "Wednesday",
                  "Thursday",
                  "Friday",
                  "Saturday",
                ].map((day, i) => (
                  <option key={day} value={i}>
                    {day}
                  </option>
                ))}
              </select>
            </label>
            <label>
              From
              <input type="time" name="start" defaultValue="09:00" required />
            </label>
            <label>
              Until
              <input type="time" name="end" defaultValue="17:00" required />
            </label>
            <button>Block time</button>
          </form>
          {blocked.length > 0 && (
            <div className="toolbar">
              <span>{blocked.length} recurring time block(s)</span>
              <button className="secondary" onClick={() => setBlocked([])}>
                Clear blocked times
              </button>
            </div>
          )}
        </details>
      </section>
      <p role="status" aria-live="polite">
        {message}
      </p>
      <p className="notice">
        {visible.length} sections shown · {excluded.length} excluded by recorded
        meeting conflicts. Seat observations are not a registration guarantee.
        Times use America/New_York.
      </p>
      {visible.length === 0 && (
        <section className="coverage">
          <h2>No sections fit these filters</h2>
          <p>
            Change the subject, semester, or filters. No fictional results are
            substituted.
          </p>
        </section>
      )}
      {visible.map((section) => (
        <article key={section.id} className="result">
          <div>
            <p className="eyebrow">
              {section.collegeName} · {section.termName}
            </p>
            <h2>
              {section.courseCode} · {section.title}
            </h2>
            <p>
              Class {section.classNumber} · {section.sectionCode} ·{" "}
              {section.delivery}
            </p>
            <p>
              <strong>Seat status: {section.seatStatus}</strong> · Observed{" "}
              {new Date(section.checkedAt).toLocaleString("en-US", {
                timeZone: "America/New_York",
              })}
            </p>
            <ul className="meetings">
              {section.meetingText.map((meeting, index) => (
                <li key={index}>
                  {meeting} · {section.dateText[index] ?? "Dates not supplied"}
                  {section.rooms[index] ? ` · ${section.rooms[index]}` : ""}
                </li>
              ))}
            </ul>
            <p className="muted">
              Instructor(s): {section.instructors.join("; ") || "Not supplied"}
            </p>
            {section.uncertainties.map((question) => (
              <p key={question} className="muted">
                {question}
              </p>
            ))}
          </div>
          <div className="result-actions">
            <a
              className="text-link"
              href="https://globalsearch.cuny.edu/CFGlobalSearchTool/search.jsp"
              target="_blank"
              rel="noreferrer"
            >
              Verify in CUNY search →
            </a>
            <button
              onClick={() => add(section)}
              disabled={section.seatStatus === "closed"}
            >
              Add to semester
            </button>
            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={compared.includes(section.id)}
                disabled={
                  !compared.includes(section.id) && comparison.length >= 3
                }
                onChange={(e) =>
                  setCompared(
                    e.target.checked
                      ? [...comparison.map((s) => s.id), section.id]
                      : compared.filter((id) => id !== section.id),
                  )
                }
              />
              Compare class {section.classNumber}
            </label>
          </div>
        </article>
      ))}
      {comparison.length > 0 && (
        <section>
          <h2>Compare sections ({comparison.length}/3)</h2>
          <div
            className="table-scroll"
            role="region"
            aria-label="Official section comparison"
            tabIndex={0}
          >
            <table>
              <caption>
                Source: CUNY Global Search · Observations, not guarantees
              </caption>
              <thead>
                <tr>
                  <th scope="col">Detail</th>
                  {comparison.map((s) => (
                    <th scope="col" key={s.id}>
                      {s.courseCode} · {s.classNumber}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[
                  "College",
                  "Meetings",
                  "Format",
                  "Seats",
                  "Commute / access",
                  "Equivalency",
                ].map((label, i) => (
                  <tr key={label}>
                    <th scope="row">{label}</th>
                    {comparison.map((s) => (
                      <td key={s.id}>
                        {
                          [
                            s.collegeName,
                            s.meetingText.join("; "),
                            s.delivery,
                            s.seatStatus,
                            "Not verified",
                            "Not verified",
                          ][i]
                        }
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <button className="secondary" onClick={() => setCompared([])}>
            Clear comparison
          </button>
        </section>
      )}
      <p className="toolbar">
        <Link className="button" href="/plan">
          Review my semester →
        </Link>
        <a
          className="text-link"
          href="https://explorer.cuny.edu/"
          target="_blank"
          rel="noreferrer"
        >
          Check equivalencies in Transfer Explorer
        </a>
      </p>
    </>
  );
}
