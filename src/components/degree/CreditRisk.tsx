import Link from "next/link";
import { AlertTriangle, ArrowRight, ArrowUpRight, GraduationCap, MessageCircle } from "lucide-react";
import { creditRisks, riskLabels } from "@/lib/degree/risk";
import type { ReviewedRecord } from "@/lib/degree/record";

function credits(n: number) {
  return n + (n === 1 ? " credit" : " credits");
}

export function CreditRiskPanel({ record }: { record: ReviewedRecord }) {
  const { items, knownCredits, unknownCredits, openRequirements } = creditRisks(record);
  if (!items.length && !openRequirements) return null;
  const headline = items.length
    ? (unknownCredits ? "At least " : "") + credits(knownCredits) + " may not count toward your degree"
    : "No completed courses are flagged";
  const semesters = knownCredits >= 12 ? Math.round((knownCredits / 12) * 10) / 10 : 0;
  const prompt = "Which of my courses may not count toward my degree, and what should I ask my advisor about each one?";
  return (
    <section className="degree-risk" aria-labelledby="degree-risk-title">
      <div className="degree-risk-head">
        <AlertTriangle size={22} aria-hidden="true" />
        <div>
          <h3 id="degree-risk-title">{headline}</h3>
          <p>
            {items.length > 0 && <>{items.length} {items.length === 1 ? "course is" : "courses are"} not applied to a requirement in your reviewed record.
              {semesters > 0 && <> That is about {semesters} full-time {semesters === 1 ? "semester" : "semesters"} of coursework at 12 credits each.</>} </>}
            {openRequirements > 0 && <>{openRequirements} unresolved {openRequirements === 1 ? "requirement needs" : "requirements need"} a course choice. </>}
            Bring these questions to your advisor before you register.
          </p>
        </div>
      </div>
      {items.length > 0 && <ul className="degree-risk-list">
        {items.map((item, i) => <li key={item.code + i}>
          <div className="degree-risk-row">
            <strong>{item.code}</strong>
            <span className={"degree-risk-tag degree-risk-" + item.kind}>{riskLabels[item.kind]}</span>
            <span className="degree-credit">{item.credits === null ? "? cr" : item.credits + " cr"}</span>
          </div>
          <p className="degree-risk-question"><span>Ask:</span> {item.question}</p>
          {item.course.source.snippet && <p className="muted">Source: {item.course.source.snippet}</p>}
        </li>)}
      </ul>}
      <button type="button" className="degree-text-button degree-no-print" onClick={() => window.dispatchEvent(
        new CustomEvent("degreepath:open-copilot", { detail: { prompt } }),
      )}><MessageCircle size={16} aria-hidden="true" /> Ask Copilot about these credits</button>
    </section>
  );
}

export function TransferOutlook({ record }: { record: ReviewedRecord }) {
  const major = record.profile.major.replace(/\s*[—-]\s*sample$/i, "").replace(/\s*\((?:AS|AA|AAS)\)\s*$/i, "").trim();
  const href = "/pathways" + (major ? "?program=" + encodeURIComponent(major) : "");
  return (
    <section className="degree-outlook degree-no-print" aria-labelledby="degree-outlook-title">
      <GraduationCap size={22} aria-hidden="true" />
      <div>
        <h3 id="degree-outlook-title">Where this degree can lead</h3>
        <p>See published agreements that connect {major ? <strong>{major}</strong> : "your associate program"} to a bachelor’s degree at a senior CUNY college, then check how your credits apply with Transfer What-If.</p>
        <div className="degree-outlook-links">
          <Link prefetch={false} href={href}>Transfer pathways {major && "for " + major} <ArrowRight size={15} aria-hidden="true" /></Link>
          <a href="https://explorer.cuny.edu/programcomparison" target="_blank" rel="noreferrer">Compare CUNY programs <ArrowUpRight size={14} aria-hidden="true" /></a>
        </div>
      </div>
    </section>
  );
}
