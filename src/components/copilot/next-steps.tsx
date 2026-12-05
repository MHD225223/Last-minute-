"use client";

import { useState } from "react";
import { ArrowRight, Check, Copy, Mail, MessageCircle } from "lucide-react";
import type { Action, Destination, Language } from "@/lib/copilot/contracts";
import { fold, permitTopic, planTopic, rankTopic } from "@/lib/copilot/guidance";
import { advisorEmail, mailtoHref, planSnapshot } from "@/lib/degree/advisor-email";
import type { ReviewedRecord } from "@/lib/degree/record";
import { creditRisks } from "@/lib/degree/risk";
import { destinationName, words } from "./words";
import styles from "./panel.module.css";

type Step = { ask: string } | { go: Destination };

function suggestions(question: string, language: Language, record: ReviewedRecord | null): { steps: Step[]; email: boolean } {
  const l = words(language);
  const topic = fold(question);
  const hasPlan = Boolean(record);
  if (permitTopic(topic)) return { email: hasPlan, steps: [
    { ask: l("Am I eligible for an ePermit?", "¿Soy elegible para un ePermit?") },
    { ask: l("What happens after my ePermit is approved?", "¿Qué pasa después de que aprueben mi ePermit?") },
    { go: "/epermit" }, { go: "/finder" },
  ] };
  if (/credit|count|flag|nonapplicable|fallthrough|credito|contar|no aplic/.test(topic)) return { email: hasPlan, steps: [
    { ask: l("Explain my proposed semesters", "Explica mis semestres propuestos") },
    { ask: l("Can a transfer pathway use these credits?", "¿Una ruta de transferencia puede usar estos créditos?") },
    { go: "/degree" },
  ] };
  if (planTopic(topic) || /degree|gradu|semest|carrera|plan/.test(topic)) return { email: hasPlan, steps: [
    { ask: l("Which of my credits may not count?", "¿Cuáles de mis créditos podrían no contar?") },
    { ask: l("Where can my degree transfer?", "¿A dónde puedo transferir con mi carrera?") },
    { go: "/degree" }, { go: "/finder" },
  ] };
  if (rankTopic(topic) || /finder|section|class|evening|online|clase|seccion|curso/.test(topic)) return { email: false, steps: [
    { ask: l("Show evening classes", "Muestra clases por la tarde") },
    { ask: l("Show online sections", "Muestra secciones en línea") },
    { go: "/finder" }, { go: "/mobility" },
  ] };
  if (/transfer|pathway|equivalen|traslad|transferen/.test(topic)) return { email: hasPlan, steps: [
    { ask: l("How do I apply for an ePermit?", "¿Cómo solicito un ePermit?") },
    { go: "/pathways" }, { go: "/finder" },
  ] };
  return { email: hasPlan, steps: [
    { ask: l("Explain my proposed semesters", "Explica mis semestres propuestos") },
    { ask: l("How do I apply for an ePermit?", "¿Cómo solicito un ePermit?") },
    { go: "/degree" },
  ] };
}

export function AdvisorEmailButtons({ record, language }: { record: ReviewedRecord; language: Language }) {
  const l = words(language);
  const [copied, setCopied] = useState(false);
  const email = advisorEmail(record, language);
  return <div className={styles.emailRow}>
    <a className={styles.actionButton} href={mailtoHref(email)}><Mail size={15} aria-hidden="true" />{l("Email my advisor", "Enviar a mi asesor")}</a>
    <button type="button" className={styles.ghostButton} onClick={() => {
      void navigator.clipboard?.writeText(email.subject + "\n\n" + email.body).then(() => setCopied(true));
    }}>{copied ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}{copied ? l("Copied", "Copiado") : l("Copy email", "Copiar correo")}</button>
  </div>;
}

export function NextSteps({ question, language, record, disabled, onAsk, onAction }: {
  question: string; language: Language; record: ReviewedRecord | null; disabled: boolean;
  onAsk: (text: string) => void; onAction: (action: Action) => void;
}) {
  const l = words(language);
  const { steps, email } = suggestions(question, language, record);
  const risky = record && /credit|count|flag|nonapplicable|fallthrough|credito|contar|no aplic/.test(fold(question)) ? creditRisks(record) : null;
  return <div className={styles.nextSteps}>
    {risky && risky.items.length > 0 && <div className={styles.fromRecord}>
      <p className={styles.nextTitle}>{l(`From your record: ${risky.knownCredits} credits may not count`, `Según tu expediente: ${risky.knownCredits} créditos podrían no contar`)}</p>
      <ul>{risky.items.map((item, i) => <li key={item.code + i}><strong>{item.code}</strong> · {item.credits ?? "?"} cr — {item.question}</li>)}</ul>
      <p className={styles.nextHint}>{l("This list stays in your browser. Confirm each course with your advisor.", "Esta lista se queda en tu navegador. Confirma cada curso con tu asesor.")}</p>
    </div>}
    <p className={styles.nextTitle}>{l("What would you like to do next?", "¿Qué quieres hacer ahora?")}</p>
    {email && record && <>
      <p className={styles.nextHint}>{l("Want to send this plan to your advisor? I’ll draft the email with your semesters and questions.",
        "¿Quieres enviar este plan a tu asesor? Prepararé el correo con tus semestres y preguntas.")}</p>
      <AdvisorEmailButtons record={record} language={language} />
    </>}
    <div className={styles.chips}>
      {steps.map((step) => "ask" in step
        ? <button key={step.ask} type="button" disabled={disabled} onClick={() => onAsk(step.ask)}><MessageCircle size={14} aria-hidden="true" />{step.ask}</button>
        : <button key={step.go} type="button" disabled={disabled} onClick={() => onAction({ kind: "navigate", path: step.go })}>
          {l("Open ", "Abrir ") + destinationName(step.go, language)}<ArrowRight size={14} aria-hidden="true" /></button>)}
    </div>
  </div>;
}

/** Shown before the first question when the student has a reviewed record. */
export function PlanGreeting({ record, language, disabled, onAsk, onAction }: {
  record: ReviewedRecord; language: Language; disabled: boolean; onAsk: (text: string) => void; onAction: (action: Action) => void;
}) {
  const l = words(language);
  const s = planSnapshot(record);
  return <section className={styles.greeting}>
    <h3>{l("Here’s where you stand", "Así va tu plan")}</h3>
    <p>
      {s.terms ? l(`Your plan has ${s.terms} semester${s.terms === 1 ? "" : "s"}, finishing ${s.finish}.`,
        `Tu plan tiene ${s.terms} semestre${s.terms === 1 ? "" : "s"} y terminas en ${s.finish}.`) : l("Your plan has no semesters yet.", "Tu plan aún no tiene semestres.")}
      {s.riskCourses > 0 && " " + l(`${s.riskCredits} credits may not count toward your degree.`, `${s.riskCredits} créditos podrían no contar para tu carrera.`)}
    </p>
    <p className={styles.nextTitle}>{l("Here’s what I’d do next:", "Esto es lo que yo haría ahora:")}</p>
    <ol className={styles.stepList}>
      {s.riskCourses > 0 && <li><button type="button" disabled={disabled} onClick={() => onAsk(l("Which of my credits may not count?", "¿Cuáles de mis créditos podrían no contar?"))}>
        {l("Review the courses that may not count", "Revisar los cursos que podrían no contar")}</button></li>}
      {s.firstTerm.length > 0 && <li><button type="button" disabled={disabled} onClick={() => onAction({ kind: "navigate", path: "/degree" })}>
        {l("Find sections for ", "Buscar secciones de ") + s.firstTerm.join(", ")}</button></li>}
      <li><span>{l("Send your plan to your advisor", "Enviar tu plan a tu asesor")}</span></li>
    </ol>
    <AdvisorEmailButtons record={record} language={language} />
  </section>;
}
