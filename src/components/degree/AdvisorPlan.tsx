import { ArrowUpRight, CalendarDays, MessageCircle, Printer } from "lucide-react";
import Link from "next/link";
import { degreeTermLabel, planDegree } from "@/lib/degree/plan";
import { electiveQuestion, finderHref, statusLabels, type ReviewedRecord } from "@/lib/degree/record";
import { PlanOrdering } from "./PlanOrdering";
import { CreditRiskPanel, TransferOutlook } from "./CreditRisk";
import { creditRisks } from "@/lib/degree/risk";
import { GradRoadmap } from "./Roadmap";
import type { DegreeDirectory } from "@/lib/degree/requests";

export function AdvisorPlan({ record, publishedTerms, onApplyOrder }: {
  record: ReviewedRecord; publishedTerms: DegreeDirectory["terms"]; onApplyOrder: (record: ReviewedRecord) => boolean;
}) {
  const { terms, held, overview } = planDegree(record);
  const profile = record.profile;
  const risk = creditRisks(record);
  function searchTerm(index: number) {
    const label = degreeTermLabel(profile.term, index);
    return publishedTerms.find(term => degreeTermLabel(term.name, 0) === label)?.id ?? (index === 0 ? profile.termId : "");
  }
  return (
    <section className="panel degree-plan" id="degree-plan" aria-labelledby="degree-plan-heading" tabIndex={-1}>
      <div className="degree-section-head">
        <div>
          <h2 id="degree-plan-heading">Proposed degree plan</h2>
          {(profile.major || profile.college) && <p>{[profile.major, profile.college].filter(Boolean).join(" · ")}</p>}
        </div>
        <div className="degree-plan-actions degree-no-print">
          <button type="button" className="degree-text-button" onClick={() => window.dispatchEvent(
            new CustomEvent("degreepath:open-copilot", { detail: { prompt: "Explain my proposed semesters and what I should confirm with my advisor." } }),
          )}><MessageCircle size={16} aria-hidden="true" /> Explain my plan</button>
          <button type="button" className="secondary degree-icon-button" onClick={() => window.print()}>
            <Printer size={17} aria-hidden="true" /> Print advisor plan
          </button>
        </div>
      </div>
      <GradRoadmap record={record} terms={terms} held={held.length} />
      <dl className="degree-metrics">
        <div><dt>Credits in needed courses</dt><dd>{overview.remainingCredits ?? "Undetermined"}</dd></div>
        <div><dt>Proposed terms</dt><dd>{overview.terms}</dd></div>
        <div><dt>Credits that may not count</dt><dd>{(risk.unknownCredits ? "≥ " : "") + risk.knownCredits}</dd></div>
      </dl>
      <CreditRiskPanel record={record} />
      <p className="degree-plan-note">
        {profile.load !== null ? "Term limit of " + profile.load + " credits. " : "No credit limit selected. "}
        {terms.length > 1 && "Later terms assume spring and fall enrollment. "}
        This plan covers the entries you reviewed. Confirm offerings, degree requirements, and eligibility with your advisor.
      </p>
      {overview.remainingCredits === null && <p className="muted">
        The reviewed entries do not establish a remaining credit total. Check missing amounts, unresolved requirements, and repeated courses against your audit.
      </p>}
      {terms.length > 0 ? <ol className="degree-timeline">
        {terms.map((term, i) => (
          <li key={i}>
            <div className="degree-term-head">
              <h3><CalendarDays aria-hidden="true" size={17} /> {degreeTermLabel(profile.term, i)}</h3>
              <span>{term.credits} {term.credits === 1 ? "credit" : "credits"}</span>
            </div>
            <ul className="degree-plan-courses">
              {term.courses.map(({ course, conditions }) => <li key={course.code}>
                <div><Link prefetch={false} href={finderHref(course.code, { ...profile, termId: searchTerm(i) })}
                  aria-label={`Find CUNY sections for ${course.code}`}><strong>{course.code}</strong></Link>
                  {course.prerequisites && course.prerequisites.length > 0 && <p className="muted">After {course.prerequisites.join(", ")}</p>}
                  {conditions.length > 0 && <p className="degree-condition"><strong>Conditional.</strong> {conditions.join(" ")}</p>}
                </div>
                <span className="degree-credit">{course.credits} cr</span>
              </li>)}
            </ul>
          </li>
        ))}
      </ol> : <p className="degree-empty-plan">
        {held.length ? "The needed courses below require confirmation before they can be placed in a term."
          : "Your record has no courses marked Needed. Add outstanding requirements from your audit to propose a term."}
      </p>}
      {held.length > 0 && <section className="degree-held">
        <h3>Resolve before scheduling</h3>
        <ul>{held.map(({ course, reasons }) => <li key={course.code}><strong>{course.code}</strong> — {reasons.join(" ")}</li>)}</ul>
      </section>}
      <PlanOrdering record={record} terms={terms} onApply={onApplyOrder} />
      <TransferOutlook record={record} />
    </section>
  );
}

export function ReviewedCourses({ record }: { record: ReviewedRecord }) {
  return (
    <section className="panel degree-reviewed" aria-labelledby="degree-reviewed-title">
      <h2 id="degree-reviewed-title">Reviewed academic record</h2>
      {Object.entries(statusLabels).map(([status, label]) => {
        const rows = record.courses.filter((row) => row.status === status);
        if (!rows.length) return null;
        return <section className="degree-record-group" key={status}>
          <h3>{label} <span>{rows.length}</span></h3>
          <ul>{rows.map((row, index) => <li key={index}>
            <div>
              <strong>{row.code || "Unresolved requirement"}</strong>{" · "}
              <span>{row.credits === null ? "Credits unknown" : row.credits + " cr"}</span>
              <p className="muted">{row.source.kind === "pdf" ? "PDF" : "Manual entry"}
                {row.source.page && " · page " + row.source.page}{row.source.snippet && " · " + row.source.snippet}</p>
              {row.status === "needed" && <p className="muted">Prerequisites {row.prerequisites === null ? "unchecked" : row.prerequisites.join(", ") || "confirmed none"}</p>}
              {electiveQuestion(row) && <p className="degree-condition">{electiveQuestion(row)}</p>}
            </div>
            {row.status === "needed" && row.code && <Link className="degree-finder degree-no-print"
              prefetch={false} href={finderHref(row.code, record.profile)} aria-label={"Find options for " + row.code}>
              Find options <ArrowUpRight size={15} aria-hidden="true" />
            </Link>}
          </li>)}</ul>
        </section>;
      })}
    </section>
  );
}
