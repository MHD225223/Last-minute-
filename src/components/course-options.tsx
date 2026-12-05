"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import type { Meeting } from "@/lib/data/types";
import {
  evaluateOptions,
  type Candidate,
  type Preferences,
} from "@/lib/ranking/options";
import { deliveryLabel, MeetingList } from "./meeting-list";

const days = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

export function CourseOptions({
  candidates,
  startDate,
  endDate,
}: {
  candidates: Candidate[];
  startDate: string;
  endDate: string;
}) {
  const [blocked, setBlocked] = useState<Meeting[]>([]);
  const [delivery, setDelivery] = useState<Preferences["delivery"]>("any");
  const [preferredTime, setPreferredTime] =
    useState<Preferences["preferredTime"]>("any");
  const [compared, setCompared] = useState<string[]>([]);
  const [error, setError] = useState("");
  const result = evaluateOptions(candidates, {
    blocked,
    delivery,
    preferredTime,
  });
  const comparison = [...result.matches, ...result.uncertain].filter((o) =>
    compared.includes(o.section.id),
  );

  function addBlock(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const start = String(data.get("start"));
    const end = String(data.get("end"));
    if (start >= end) {
      setError(
        "End time must be after start time. Split overnight commitments into two blocks.",
      );
      return;
    }
    setError("");
    setBlocked([
      ...blocked,
      {
        weekday: Number(data.get("weekday")),
        start,
        end,
        startDate,
        endDate,
        kind: "lecture",
      },
    ]);
  }

  return (
    <>
      <section
        className="planning-controls"
        aria-label="Schedule and preferences"
      >
        <div>
          <h3>Make it fit your week</h3>
          <p className="muted">
            Block recurring commitments for this semester. Every lecture and
            required lab is checked. Times use America/New_York.
          </p>
          <form onSubmit={addBlock} className="block-form">
            <label>
              Unavailable day
              <select name="weekday" defaultValue="1">
                {days.map((d, i) => (
                  <option key={d} value={i}>
                    {d}
                  </option>
                ))}
              </select>
            </label>
            <label>
              From
              <input name="start" type="time" defaultValue="09:00" required />
            </label>
            <label>
              Until
              <input name="end" type="time" defaultValue="17:00" required />
            </label>
            <button type="submit">Block time</button>
          </form>
          {error && (
            <p role="alert" className="warning">
              {error}
            </p>
          )}
          <ul className="blocked-list">
            {blocked.map((b, i) => (
              <li key={i}>
                {days[b.weekday]} {b.start}–{b.end}{" "}
                <button
                  className="secondary"
                  type="button"
                  onClick={() => setBlocked(blocked.filter((_, j) => j !== i))}
                  aria-label={`Remove ${days[b.weekday]} ${b.start} block`}
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        </div>
        <div className="preference-fields">
          <label>
            Required delivery format
            <select
              value={delivery}
              onChange={(e) =>
                setDelivery(e.target.value as Preferences["delivery"])
              }
            >
              <option value="any">Any format</option>
              {Object.entries(deliveryLabel).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Optional time preference
            <select
              value={preferredTime}
              onChange={(e) =>
                setPreferredTime(e.target.value as Preferences["preferredTime"])
              }
            >
              <option value="any">No preference</option>
              <option value="daytime">Daytime (before 17:00)</option>
              <option value="evening">Evening (17:00 onward)</option>
            </select>
          </label>
        </div>
      </section>
      <p role="status" aria-live="polite" className="notice">
        {result.matches.length} schedule options · {result.uncertain.length}{" "}
        need confirmation · {result.excluded.length} excluded. Preferences never
        override a conflict. Comparison selections hidden by filters are not
        shown.
      </p>
      {result.matches.length === 0 && (
        <p className="coverage">
          No confirmed schedule options fit these filters. Review the uncertain
          options or adjust your blocked time and delivery format.
        </p>
      )}
      {[
        { title: "Offered sections", items: result.matches },
        { title: "Needs confirmation", items: result.uncertain },
      ].map(
        (group) =>
          group.items.length > 0 && (
            <section key={group.title}>
              <h3>
                {group.title} ({group.items.length})
              </h3>
              {group.items.map((o) => (
                <article
                  className="result"
                  key={`${o.equivalency.id}-${o.section.id}`}
                >
                  <div>
                    <p className="muted">{o.collegeName} · Demo data</p>
                    <h4>
                      {o.hostCourse.code} · Section {o.section.sectionCode}
                    </h4>
                    <p>
                      {deliveryLabel[o.section.delivery]} ·{" "}
                      {o.hostCourse.credits} host credits · Seats:{" "}
                      {o.section.seatStatus}
                    </p>
                    <MeetingList sections={[o.section, ...o.linkedSections]} />
                    <p className="muted">
                      Recognized as {o.homeCourse.code} at your home college.
                    </p>
                    {o.reasons.map((reason) => (
                      <p
                        key={reason}
                        className={
                          group.title === "Needs confirmation"
                            ? "warning"
                            : "muted"
                        }
                      >
                        {reason}
                      </p>
                    ))}
                  </div>
                  <div className="result-actions">
                    <Link
                      className="text-link"
                      href={`/courses/${o.section.id}?home=${o.homeCourse.id}`}
                    >
                      View details →
                    </Link>
                    <label className="checkbox-label">
                      <input
                        type="checkbox"
                        checked={compared.includes(o.section.id)}
                        disabled={
                          !compared.includes(o.section.id) &&
                          comparison.length >= 3
                        }
                        onChange={(e) =>
                          setCompared(
                            e.target.checked
                              ? [
                                  ...comparison.map((item) => item.section.id),
                                  o.section.id,
                                ]
                              : compared.filter((id) => id !== o.section.id),
                          )
                        }
                      />
                      Compare section {o.section.sectionCode}
                    </label>
                  </div>
                </article>
              ))}
            </section>
          ),
      )}
      {result.excluded.length > 0 && (
        <details className="coverage">
          <summary>Excluded sections ({result.excluded.length})</summary>
          {result.excluded.map((o) => (
            <p key={o.section.id}>
              <strong>
                {o.hostCourse.code} · {o.section.sectionCode}:
              </strong>{" "}
              {o.reasons.join("; ")}
            </p>
          ))}
        </details>
      )}
      {comparison.length > 0 && (
        <section className="comparison">
          <h3>Compare your options ({comparison.length}/3)</h3>
          <p className="muted">
            Choose two or three sections. These are alternatives, not a
            validated combined schedule.
          </p>
          <div
            className="table-scroll"
            tabIndex={0}
            role="region"
            aria-label="Course comparison"
          >
            <table>
              <caption>Fictional sections · Demo data</caption>
              <thead>
                <tr>
                  <th scope="col">Detail</th>
                  {comparison.map((o) => (
                    <th scope="col" key={o.section.id}>
                      {o.hostCourse.code} · {o.section.sectionCode}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th scope="row">College</th>
                  {comparison.map((o) => (
                    <td key={o.section.id}>{o.collegeName}</td>
                  ))}
                </tr>
                <tr>
                  <th scope="row">Meetings and labs</th>
                  {comparison.map((o) => (
                    <td key={o.section.id}>
                      <MeetingList
                        sections={[o.section, ...o.linkedSections]}
                      />
                    </td>
                  ))}
                </tr>
                <tr>
                  <th scope="row">Format / credits</th>
                  {comparison.map((o) => (
                    <td key={o.section.id}>
                      {deliveryLabel[o.section.delivery]} /{" "}
                      {o.hostCourse.credits}
                    </td>
                  ))}
                </tr>
                <tr>
                  <th scope="row">Seats</th>
                  {comparison.map((o) => (
                    <td key={o.section.id}>
                      {o.section.seatStatus} (demo observation)
                    </td>
                  ))}
                </tr>
                <tr>
                  <th scope="row">Commute and access</th>
                  {comparison.map((o) => (
                    <td key={o.section.id}>Unknown · Needs confirmation</td>
                  ))}
                </tr>
                <tr>
                  <th scope="row">Fit / questions</th>
                  {comparison.map((o) => (
                    <td key={o.section.id}>{o.reasons.join("; ")}</td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
          <button className="secondary" onClick={() => setCompared([])}>
            Clear comparison
          </button>
        </section>
      )}
    </>
  );
}
