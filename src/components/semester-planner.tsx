"use client";

import { useState } from "react";
import Link from "next/link";
import { demoProvider } from "@/lib/data/provider";
import {
  suggestCourses,
  validatePlan,
  type AcademicRecord,
  type CourseStatus,
  type Requirement,
} from "@/lib/rules/planner";
import { MeetingList, deliveryLabel } from "./meeting-list";

const requirements: Requirement[] = [
  { id: "writing", title: "Writing foundation", courseIds: ["c-home-eng101"] },
  { id: "algebra", title: "Algebra foundation", courseIds: ["c-home-math101"] },
  {
    id: "programming",
    title: "Programming foundation",
    courseIds: ["c-home-cs101"],
  },
  {
    id: "calculus",
    title: "Calculus foundation",
    courseIds: ["c-home-math201"],
  },
];
const initial: AcademicRecord = {
  reviewed: false,
  courses: [
    { courseId: "c-home-eng101", status: "completed" },
    { courseId: "c-home-math101", status: "in-progress" },
  ],
};
const storageKey = "pathpilot-demo-plan-v1";
const { catalog } = demoProvider;
const homeCourses = catalog.courses.filter((c) => c.collegeId === "col-home");
const statusLabels = {
  completed: "Completed / passing and accepted",
  "in-progress": "In progress",
  failed: "Not passed",
};

export function SemesterPlanner() {
  const [record, setRecord] = useState<AcademicRecord>(initial);
  const [target, setTarget] = useState(9);
  const [selected, setSelected] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  const offeredCourses = homeCourses.filter(
    (c) => sectionChoices(c.id).length > 0,
  );
  const suggestions = suggestCourses(
    offeredCourses,
    requirements,
    record,
    target,
  );
  const planItems = Object.entries(selected).flatMap(
    ([courseId, sectionId]) => {
      const course = catalog.courses.find((c) => c.id === courseId);
      const detail = demoProvider.getSection(sectionId);
      const requirement = requirements.find((r) =>
        r.courseIds.includes(courseId),
      );
      return course && detail && requirement
        ? [{ course, detail, requirement }]
        : [];
    },
  );
  const validation = validatePlan(
    planItems.map((item) => item.detail.section),
    catalog.sections,
  );
  const credits = planItems.reduce((sum, item) => sum + item.course.credits, 0);
  const conditional = suggestions.filter(
    (s) => s.conditional && selected[s.course.id],
  );
  const suggestedCredits = suggestions.reduce(
    (sum, s) => sum + s.course.credits,
    0,
  );

  function updateStatus(courseId: string, status: string) {
    setRecord({
      reviewed: false,
      courses: [
        ...record.courses.filter((c) => c.courseId !== courseId),
        ...(status ? [{ courseId, status: status as CourseStatus }] : []),
      ],
    });
    setSelected({});
    setMessage("Academic inputs changed. Review them again before planning.");
  }

  function save() {
    try {
      localStorage.setItem(
        storageKey,
        JSON.stringify({ record, target, selected }),
      );
      setMessage(
        "Demo plan saved on this browser. No information was sent to a server.",
      );
    } catch {
      setMessage(
        "This browser could not save the demo plan. You can still print it.",
      );
    }
  }
  function load() {
    try {
      const raw = localStorage.getItem(storageKey);
      if (!raw) {
        setMessage("No saved demo plan was found on this browser.");
        return;
      }
      const saved = JSON.parse(raw);
      if (
        !saved ||
        !saved.record ||
        !Array.isArray(saved.record.courses) ||
        typeof saved.record.reviewed !== "boolean" ||
        !Number.isInteger(saved.target) ||
        saved.target < 3 ||
        saved.target > 18 ||
        !saved.selected ||
        typeof saved.selected !== "object" ||
        Array.isArray(saved.selected)
      )
        throw Error("Invalid saved plan");
      const seen = new Set<string>();
      for (const entry of saved.record.courses) {
        if (
          !entry ||
          !homeCourses.some((c) => c.id === entry.courseId) ||
          !Object.hasOwn(statusLabels, entry.status) ||
          seen.has(entry.courseId)
        )
          throw Error("Invalid academic record");
        seen.add(entry.courseId);
      }
      const allowed = suggestCourses(
        offeredCourses,
        requirements,
        saved.record,
        saved.target,
      );
      for (const [courseId, sectionId] of Object.entries(saved.selected)) {
        if (
          !allowed.some((s) => s.course.id === courseId) ||
          typeof sectionId !== "string" ||
          !sectionChoices(courseId).some((s) => s.id === sectionId)
        )
          throw Error("Saved sections need review");
      }
      setRecord(saved.record);
      setTarget(saved.target);
      setSelected(saved.selected);
      setMessage(
        "Saved demo plan loaded and rechecked against the current records.",
      );
    } catch {
      setMessage(
        "The saved plan could not be validated. Start a new demo plan.",
      );
    }
  }

  return (
    <main id="main" className="container planner">
      <p className="eyebrow">MY SEMESTER · DEMO DATA</p>
      <h1>A next step you can explain.</h1>
      <p className="intro">
        Review a fictional academic record, choose next-semester courses, and
        check the whole schedule. No personal audit or account is needed.
      </p>
      <div className="toolbar no-print">
        <button className="secondary" onClick={load}>
          Load saved demo
        </button>
        <button
          className="secondary"
          onClick={() => {
            setRecord(initial);
            setSelected({});
            setTarget(9);
            setMessage("Started a fresh sample. Your saved copy is unchanged.");
          }}
        >
          Start fresh sample
        </button>
      </div>
      <p role="status" aria-live="polite">
        {message}
      </p>
      <section className="coverage no-print">
        <h2>1. Review the sample record</h2>
        <p>
          Demo Home College · Demo Computing Foundations · Catalog 2026 · Spring
          2027
        </p>
        <p className="notice">
          Source: fictional sample audit, page 1. ENG 101: completed and
          accepted. MATH 101: in progress. CS 101 and MATH 201: unfinished. This
          sample requires one course per requirement group, does not allow
          double counting, and uses passing completion for prerequisites. It is
          not a complete real program.
        </p>
        <div className="audit-fields">
          {homeCourses.map((c) => (
            <label key={c.id}>
              {c.code} · {c.title}
              <select
                value={
                  record.courses.find((entry) => entry.courseId === c.id)
                    ?.status ?? ""
                }
                onChange={(e) => updateStatus(c.id, e.target.value)}
              >
                <option value="">Not taken / unresolved</option>
                {Object.entries(statusLabels).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
        <label className="checkbox-label review-check">
          <input
            type="checkbox"
            checked={record.reviewed}
            onChange={(e) => {
              setRecord({ ...record, reviewed: e.target.checked });
              setSelected({});
              setMessage(
                e.target.checked
                  ? "Sample record confirmed. Suggestions recalculated."
                  : "Review the sample record before planning.",
              );
            }}
          />
          I reviewed these fictional course statuses and the sample rules.
        </label>
      </section>
      <section className="coverage no-print">
        <h2>2. Choose next-semester courses</h2>
        <label className="credit-input">
          Target credits
          <input
            type="number"
            min="3"
            max="18"
            step="1"
            value={target}
            onChange={(e) => {
              const value = Number(e.target.value);
              if (Number.isInteger(value) && value >= 3 && value <= 18) {
                setTarget(value);
                setSelected({});
              }
            }}
          />
        </label>
        {!record.reviewed ? (
          <p className="warning">
            Confirm the record above before requesting personalized suggestions.
          </p>
        ) : (
          <>
            <p>
              {suggestions.length} suggested courses · {suggestedCredits}{" "}
              credits within your {target}-credit target. Suggestions cover
              represented rules and known Spring 2027 offerings only.
            </p>
            {suggestions.length === 0 && (
              <p>
                No eligible unfinished courses fit this credit target and
                reviewed record. Review prerequisites, completed requirements,
                and the target.
              </p>
            )}
            {suggestions.map((s) => (
              <article className="result" key={s.course.id}>
                <div>
                  <h3>
                    {s.course.code} · {s.course.title}
                  </h3>
                  <p>
                    {s.course.credits} credits · {s.requirement.title}
                  </p>
                  {s.reasons.map((reason) => (
                    <p
                      key={reason}
                      className={s.conditional ? "warning" : "muted"}
                    >
                      {reason}
                    </p>
                  ))}
                </div>
                <label>
                  Choose a section
                  <select
                    value={selected[s.course.id] ?? ""}
                    onChange={(e) =>
                      setSelected(
                        e.target.value
                          ? { ...selected, [s.course.id]: e.target.value }
                          : Object.fromEntries(
                              Object.entries(selected).filter(
                                ([id]) => id !== s.course.id,
                              ),
                            ),
                      )
                    }
                  >
                    <option value="">Not selected</option>
                    {sectionChoices(s.course.id).map((section) => (
                      <option key={section.id} value={section.id}>
                        {
                          catalog.courses.find((c) => c.id === section.courseId)
                            ?.code
                        }{" "}
                        · {section.sectionCode} ·{" "}
                        {deliveryLabel[section.delivery]} · {section.seatStatus}
                      </option>
                    ))}
                  </select>
                  {sectionChoices(s.course.id).length === 0 && (
                    <span className="warning">
                      No offered section is known.
                    </span>
                  )}
                </label>
              </article>
            ))}
          </>
        )}
      </section>
      <section className="coverage">
        <h2>3. Your proposed semester</h2>
        <p>
          <strong>{credits} selected credits</strong> / {target} target · Spring
          2027 · Demo data
        </p>
        {planItems.length === 0 ? (
          <p>
            No courses selected yet. Review your record and choose sections
            above.
          </p>
        ) : (
          <>
            <p
              role="status"
              className={validation.conflicts.length ? "warning" : "muted"}
            >
              {validation.conflicts.length
                ? `${validation.conflicts.length} meeting conflict(s). Change a section before using this plan.`
                : "No meeting overlaps found in the recorded lectures and required labs."}
            </p>
            {validation.conflicts.map((conflict) => (
              <p className="warning" key={conflict}>
                {describeIssue(conflict)}
              </p>
            ))}
            {validation.questions.map((question) => (
              <p className="warning" key={question}>
                {describeIssue(question)}
              </p>
            ))}
            {conditional.map((s) => (
              <p className="warning" key={s.course.id}>
                {s.course.code}: conditional on passing in-progress
                prerequisites or corequisites.
              </p>
            ))}
            {planItems.map(({ course, detail, requirement }) => (
              <article className="plan-item" key={course.id}>
                <h3>
                  {course.code} · {course.title}
                </h3>
                <p>
                  {course.credits} home credits · {requirement.title} · Demo
                  data
                </p>
                <p>
                  Selected:{" "}
                  {
                    catalog.courses.find(
                      (c) => c.id === detail.section.courseId,
                    )?.code
                  }{" "}
                  · Section {detail.section.sectionCode} · Spring 2027
                </p>
                <MeetingList
                  sections={[detail.section, ...detail.linkedSections]}
                />
                <p className="muted">
                  Fixture observation: {detail.section.checkedAt}. Source:
                  versioned demo catalog; no official mapping or seat
                  verification.
                </p>
                <button
                  className="secondary no-print"
                  onClick={() =>
                    setSelected(
                      Object.fromEntries(
                        Object.entries(selected).filter(
                          ([id]) => id !== course.id,
                        ),
                      ),
                    )
                  }
                >
                  Remove {course.code}
                </button>
              </article>
            ))}
            <p className="notice">
              Open questions for an advisor: confirm minimum grades and program
              applicability, campus approvals, actual seats, travel time between
              commitments, and building/transit access. Travel buffers are not
              checked because route data is unavailable. All times use
              America/New_York.
            </p>
          </>
        )}
        <div className="toolbar no-print">
          <button
            onClick={save}
            disabled={!record.reviewed || planItems.length === 0}
          >
            Save demo plan
          </button>
          <button
            className="secondary"
            onClick={() => window.print()}
            disabled={planItems.length === 0}
          >
            Print / save PDF
          </button>
          <button
            className="secondary"
            onClick={() => {
              try {
                localStorage.removeItem(storageKey);
                setMessage("Saved demo plan deleted from this browser.");
              } catch {
                setMessage("Could not access browser storage.");
              }
            }}
          >
            Delete saved demo
          </button>
        </div>
      </section>
      <section className="coverage">
        <h2>Before you request an ePermit</h2>
        <ol>
          <li>
            Review degree applicability and transfer direction with your
            college.
          </li>
          <li>
            Check current eligibility and campus instructions in{" "}
            <a
              href="https://www.cuny.edu/about/administration/offices/registrar/resources/epermit/"
              target="_blank"
              rel="noreferrer"
            >
              CUNY’s official ePermit guidance
            </a>
            .
          </li>
          <li>Confirm any host-college process and available seats.</li>
          <li>
            An approved ePermit does not register you for the host course or
            guarantee a seat.
          </li>
        </ol>
        <p className="muted">
          Official guidance linked for review; this app does not submit or
          confirm requests.
        </p>
      </section>
      <Link className="text-link no-print" href="/search">
        Explore more course alternatives →
      </Link>
    </main>
  );
}

function sectionChoices(courseId: string) {
  const direct = catalog.sections.filter(
    (s) => s.courseId === courseId && s.termId === "2027-spring",
  );
  const equivalent = demoProvider
    .findEquivalents(courseId, "2027-spring")
    .flatMap((r) => r.sections);
  return [...direct, ...equivalent].filter((s) => s.seatStatus !== "closed");
}

function describeIssue(issue: string) {
  return catalog.sections.reduce(
    (text, section) =>
      text.replaceAll(
        section.id,
        `${catalog.courses.find((c) => c.id === section.courseId)?.code ?? "Course"} section ${section.sectionCode}`,
      ),
    issue,
  );
}
