import { type DegreeCourse, type ReviewedRecord } from "./record";

export type RiskKind = "fallthrough" | "grade" | "repeated" | "nonapplicable" | "unclear";

export const riskLabels: Record<RiskKind, string> = {
  fallthrough: "Not used by a requirement",
  grade: "Grade may not satisfy the requirement",
  repeated: "Repeated course",
  nonapplicable: "Marked nonapplicable",
  unclear: "Placement unclear",
};

export interface CreditRisk {
  code: string;
  credits: number | null;
  kind: RiskKind;
  question: string;
  course: DegreeCourse;
}

export interface CreditRiskSummary {
  items: CreditRisk[];
  /** Sum of the known credit values among at-risk courses. */
  knownCredits: number;
  /** At-risk courses whose credit value is unknown. */
  unknownCredits: number;
  /** Unresolved requirements without a course code (not credits at risk, but still open). */
  openRequirements: number;
}

const fallthrough = /\b(?:fall[\s-]?through|additional courses taken|other courses|electives? (?:(?:courses|classes) )?not allowed|not (?:applied|counted))\b/i;
const weakGrade = /\b(?:insufficient|non[- ]contributing)\b|\bgrade\s*[:=]?\s*(?:F|W|NC|INC|D[+-]?)(?![\w+-])|\b(?:F|W|NC|INC)\s+\(?\d/i;

function classify(row: DegreeCourse, repeated: boolean): RiskKind {
  const note = row.source.snippet;
  if (weakGrade.test(note)) return "grade";
  if (fallthrough.test(note)) return "fallthrough";
  if (repeated) return "repeated";
  return row.status === "nonapplicable" ? "nonapplicable" : "unclear";
}

function question(kind: RiskKind, code: string): string {
  switch (kind) {
    case "fallthrough": return "Can " + code + " count as a free elective or toward another requirement, or should I petition to apply it?";
    case "grade": return "Does my grade in " + code + " meet the minimum for this requirement, or do I need to repeat it?";
    case "repeated": return "Which attempt of " + code + " counts, and are the other credits lost?";
    case "nonapplicable": return "Why does " + code + " not apply, and would it count under a different major or a transfer pathway?";
    case "unclear": return "Where does " + code + " apply in my degree, and does it count toward graduation?";
  }
}

/**
 * Courses the student has already taken (or transferred) that may not count toward the degree.
 * This highlights questions for an advisor; it never decides applicability on its own.
 */
export function creditRisks(record: ReviewedRecord): CreditRiskSummary {
  const counts = new Map<string, number>();
  for (const row of record.courses) if (row.code) counts.set(row.code, (counts.get(row.code) ?? 0) + 1);
  const items: CreditRisk[] = [];
  let openRequirements = 0;
  for (const row of record.courses) {
    if (row.status !== "nonapplicable" && row.status !== "unresolved") continue;
    if (!row.code) { openRequirements++; continue; }
    const kind = classify(row, (counts.get(row.code) ?? 0) > 1);
    items.push({ code: row.code, credits: row.credits, kind, question: question(kind, row.code), course: row });
  }
  const knownHundredths = items.reduce((sum, item) => sum + (item.credits === null ? 0 : Math.round(item.credits * 100)), 0);
  return {
    items,
    knownCredits: knownHundredths / 100,
    unknownCredits: items.filter((item) => item.credits === null).length,
    openRequirements,
  };
}
