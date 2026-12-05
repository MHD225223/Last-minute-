import { ArrowRight, ArrowUpRight } from "lucide-react";
import type { Action, ChatReply, Language } from "@/lib/copilot/contracts";
import { sourceLinks } from "@/lib/copilot/evidence";
import { destinationName, fallbackLabel, words } from "./words";
import styles from "./panel.module.css";

function filterDescription(action: Extract<Action, { kind: "filters" }>, language: Language): string[] {
  const l = words(language);
  const names = { q: l("Course", "Curso"), college: l("Home college", "Institución de origen"), term: l("Term", "Período"),
    evening: l("Evening", "Horario de tarde"), stepFree: l("Step-free", "Sin escalones"), format: l("Format", "Modalidad") };
  const formats = { online: l("Online", "En línea"), hybrid: l("Hybrid", "Híbrida"), "in-person": l("In person", "Presencial") };
  return (Object.keys(action.filters) as Array<keyof typeof names>).map((key) => {
    const value = action.filters[key];
    if (value === null) return l("Clear ", "Quitar ") + names[key].toLocaleLowerCase(language);
    if (key === "evening" || key === "stepFree") return names[key];
    const format = action.filters.format;
    return names[key] + " · " + (key === "format" && format ? formats[format] : value);
  });
}

export function Answer({ reply, onAction, disabled }: { reply: ChatReply; onAction: (action: Action) => void; disabled: boolean }) {
  const l = words(reply.language);
  const labels = { evidence: l("Evidence", "Evidencia"), estimate: l("Estimate", "Estimación"), advisor: l("Advisor check", "Consultar con asesoría") };
  const origins = { finder: l("Shared finder results", "Resultados compartidos"), record: l("Shared degree summary", "Resumen de carrera compartido"),
    method: l("Finder ranking rules", "Orden del buscador") };
  return <div className={styles.answer} lang={reply.language}>
    <p className={styles.byline}>{reply.mode === "model" ? l("Model-assisted guidance · ", "Guía asistida por modelo · ") + reply.provider :
      l("Built-in guidance", "Guía integrada")}</p>
    {reply.mode === "builtin" && <p className={styles.modelNote}>{fallbackLabel(reply.reason, reply.provider, reply.language)}</p>}
    {reply.blocks.map((block, index) => <div className={styles.fact} key={index}>
      <span className={styles.factLabel}>{labels[block.kind]}{block.origin && " · " + origins[block.origin]}</span>
      <p>{block.text}</p>
      <div className={styles.links}>{sourceLinks(block, reply.language).map((source) => <a key={source.url} href={source.url} target="_blank" rel="noopener noreferrer">
        {block.origin && l("Check in ", "Consultar en ")}{source.title}<ArrowUpRight aria-hidden="true" size={13} />
      </a>)}</div>
    </div>)}
    {reply.action && <div className={styles.proposal}>
      {reply.action.kind === "filters" && <ul aria-label={l("Proposed finder changes", "Cambios propuestos")} className={styles.filterList}>
        {filterDescription(reply.action, reply.language).map((item) => <li key={item}>{item}</li>)}
      </ul>}
      <button type="button" className={styles.actionButton} disabled={disabled} onClick={() => { if (reply.action) onAction(reply.action); }}>
        {reply.action.kind === "filters" ? l("Apply finder filters", "Aplicar filtros") :
          l("Open ", "Abrir ") + destinationName(reply.action.path, reply.language)} <ArrowRight size={15} aria-hidden="true" />
      </button>
    </div>}
  </div>;
}
