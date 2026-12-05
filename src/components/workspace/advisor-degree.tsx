import type { ReviewedRecord } from "@/lib/degree/record";
import { degreeTermLabel, planDegree } from "@/lib/degree/plan";
import Link from "next/link";

export function AdvisorDegree({ record }: { record: ReviewedRecord }) {
  const plan = planDegree(record);
  const flagged = record.courses.filter(c => c.status === "nonapplicable" || c.status === "unresolved");
  return <section className="coverage advisor-degree">
    <div className="section-heading"><div><p className="eyebrow">Student-reviewed record</p><h2>Proposed degree path</h2></div><Link className="text-link no-print" href="/degree">Review academic inputs</Link></div>
    <p>{[record.profile.college, record.profile.major, record.profile.term].filter(Boolean).join(" · ") || "Reviewed academic information"}{record.profile.load !== null && ` · ${record.profile.load} credits per term`}</p>
    {plan.terms.length > 0 && <ol className="advisor-terms">{plan.terms.map((term,i) => <li key={i}><strong>{degreeTermLabel(record.profile.term, i)} · {term.credits} credits</strong><ul>{term.courses.map(({ course,conditions }) => <li key={course.code}>{course.code}{conditions.length > 0 && <small> — {conditions.join(" ")}</small>}</li>)}</ul></li>)}</ol>}
    {plan.held.length > 0 && <p><strong>Needs planning review.</strong> {plan.held.map(h => h.course.code).join(", ")}</p>}
    {flagged.length > 0 && <p><strong>Flagged entries.</strong> {flagged.map(c => (c.code || "Unidentified requirement") + (c.status === "nonapplicable" ? " (outside the degree)" : " (unresolved)")).join(", ")}</p>}
    <p className="muted">Future terms are proposed from the reviewed inputs. The college confirms offerings, requirements, and graduation eligibility.</p>
  </section>;
}
