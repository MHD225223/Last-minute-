import { degreeTermLabel, planDegree } from "./plan";
import { creditRisks } from "./risk";
import type { ReviewedRecord } from "./record";

type Language = "en" | "es";

export interface PlanSnapshot {
  terms: number;
  finish: string;
  riskCredits: number;
  riskCourses: number;
  held: number;
  firstTerm: string[];
}

export function planSnapshot(record: ReviewedRecord): PlanSnapshot {
  const { terms, held } = planDegree(record);
  const risk = creditRisks(record);
  return {
    terms: terms.length,
    finish: terms.length ? degreeTermLabel(record.profile.term, terms.length - 1) : "",
    riskCredits: risk.knownCredits,
    riskCourses: risk.items.length,
    held: held.length + risk.openRequirements,
    firstTerm: terms[0]?.courses.map((c) => c.course.code) ?? [],
  };
}

/** A ready-to-send advisor email built only from the reviewed record. The student adds the recipient. */
export function advisorEmail(record: ReviewedRecord, language: Language): { subject: string; body: string } {
  const l = (en: string, es: string) => (language === "es" ? es : en);
  const { terms, held } = planDegree(record);
  const risk = creditRisks(record);
  const { major, college, term } = record.profile;
  const lines: string[] = [
    l("Hello,", "Hola:"),
    "",
    l("I put together a proposed plan for the rest of my degree", "Preparé un plan propuesto para el resto de mi carrera") +
      (major ? " (" + major + (college ? ", " + college : "") + ")" : "") +
      l(" and would like to review it with you before I register.", " y me gustaría revisarlo con usted antes de inscribirme."),
    "",
    l("PROPOSED SEMESTERS", "SEMESTRES PROPUESTOS"),
    ...terms.map((t, i) => "- " + degreeTermLabel(term, i) + " (" + t.credits + " cr): " +
      t.courses.map((c) => c.course.code + (c.conditions.length ? "*" : "")).join(", ")),
  ];
  if (terms.some((t) => t.courses.some((c) => c.conditions.length)))
    lines.push(l("* depends on finishing a course in progress", "* depende de aprobar un curso en curso"));
  if (risk.items.length) {
    lines.push("", l("CREDITS THAT MAY NOT COUNT", "CRÉDITOS QUE PODRÍAN NO CONTAR") + " (" + risk.knownCredits + " cr)");
    for (const item of risk.items) lines.push("- " + item.code + ": " + item.question);
  }
  if (held.length || risk.openRequirements) {
    lines.push("", l("STILL TO RESOLVE", "PENDIENTE DE RESOLVER"));
    for (const h of held) lines.push("- " + h.course.code + ": " + h.reasons.join(" "));
    if (risk.openRequirements) lines.push("- " + risk.openRequirements + l(" open requirement(s) that need a course choice", " requisito(s) abierto(s) sin curso elegido"));
  }
  lines.push("", l("Could we meet to confirm this plan? Thank you!", "¿Podríamos reunirnos para confirmar este plan? ¡Gracias!"), "",
    l("(Prepared with Degree Path Copilot from my reviewed DegreeWorks record.)", "(Preparado con Degree Path Copilot a partir de mi expediente de DegreeWorks revisado.)"));
  return {
    subject: l("Degree plan review", "Revisión de mi plan de estudios") + (major ? " · " + major : ""),
    body: lines.join("\n"),
  };
}

export function mailtoHref(email: { subject: string; body: string }): string {
  return "mailto:?subject=" + encodeURIComponent(email.subject) + "&body=" + encodeURIComponent(email.body);
}
