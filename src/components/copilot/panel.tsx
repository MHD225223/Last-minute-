"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { ArrowUp, ArrowUpRight, BookOpen, ChevronRight, Compass, Languages, ListOrdered, SlidersHorizontal, Undo2, X } from "lucide-react";
import { isObject, sources, type AcademicContext, type Language, type Provider } from "@/lib/copilot/contracts";
import { messageLimit, readFinder, readRecord, singleLine } from "@/lib/copilot/input";
import { publishReviewedContext } from "@/lib/degree/overview";
import { Answer } from "./answer";
import { NextSteps, PlanGreeting } from "./next-steps";
import { useReviewedRecord } from "@/components/workspace/use-reviewed-record";
import { useAction } from "./use-action";
import { getProvider, useChat } from "./use-chat";
import { words } from "./words";
import styles from "./panel.module.css";

function trapTab(event: KeyboardEvent<HTMLDialogElement>) {
  if (event.key !== "Tab") return;
  const controls = Array.from(event.currentTarget.querySelectorAll<HTMLElement>(
    'button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), summary',
  )).filter((node) => node.getClientRects().length && !node.closest("details:not([open]) > :not(summary)"));
  const first = controls[0];
  const last = controls.at(-1);
  if (event.shiftKey && (document.activeElement === first || !controls.includes(document.activeElement as HTMLElement))) {
    event.preventDefault();
    last?.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first?.focus();
  }
}

export function CopilotPanel() {
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const context = useRef<AcademicContext>({});
  const messageBox = useRef<HTMLTextAreaElement>(null);
  const conversation = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [language, setLanguage] = useState<Language>("en");
  const [share, setShare] = useState(false);
  const [draft, setDraft] = useState("");
  const [invalid, setInvalid] = useState(false);
  const [model, setModel] = useState<Provider | null | "checking" | "unknown">("checking");
  const { turns, busy, send, stop, clearPrevious, translateLast } = useChat();
  const actions = useAction(language);
  const record = useReviewedRecord();
  const l = words(language);

  useEffect(() => {
    let metadata: AbortController | undefined;
    function show(event: Event) {
      if (!dialog.current) return;
      const detail: unknown = event instanceof CustomEvent ? event.detail : null;
      const prompt = isObject(detail) ? singleLine(detail.prompt, messageLimit) : null;
      if (prompt) {
        setDraft(prompt);
        setInvalid(false);
        setShare(false);
      }
      if (dialog.current.open) { if (prompt) messageBox.current?.focus(); return; }
      opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      dialog.current.showModal();
      (prompt ? messageBox.current : title.current)?.focus();
      setOpen(true);
      setShare(false);
      window.dispatchEvent(new Event("degreepath:request-context"));
      metadata?.abort();
      const controller = new AbortController();
      metadata = controller;
      setModel("checking");
      const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(5000)]);
      void getProvider(signal).then(
        (value) => { if (!controller.signal.aborted) setModel(value); },
        () => { if (!controller.signal.aborted) setModel("unknown"); },
      );
    }
    const finder = (event: Event) => { context.current.finder = readFinder((event as CustomEvent<unknown>).detail); };
    const record = (event: Event) => { context.current.record = readRecord((event as CustomEvent<unknown>).detail); };
    window.addEventListener("degreepath:finder", finder);
    window.addEventListener("degreepath:record", record);
    window.addEventListener("degreepath:request-context", publishReviewedContext);
    window.addEventListener("degreepath:open-copilot", show);
    return () => {
      metadata?.abort();
      window.removeEventListener("degreepath:open-copilot", show);
      window.removeEventListener("degreepath:finder", finder);
      window.removeEventListener("degreepath:record", record);
      window.removeEventListener("degreepath:request-context", publishReviewedContext);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = before; };
  }, [open]);
  useEffect(() => {
    if (!open || !conversation.current) return;
    const scroll = conversation.current;
    const latest = scroll.querySelector("article:last-child");
    if (latest) scroll.scrollTop += latest.getBoundingClientRect().top - scroll.getBoundingClientRect().top - 12;
  }, [turns, open]);

  function closed() {
    setOpen(false);
    setShare(false);
    stop();
    clearPrevious();
    actions.cancelCheck();
    if (opener.current?.isConnected) opener.current.focus({ preventScroll: true });
  }

  function submit(text: string) {
    if (busy) return;
    const message = singleLine(text.replace(/[\n\r\t]+/g, " "), messageLimit);
    if (!message) { setInvalid(true); messageBox.current?.focus(); return; }
    if (share) window.dispatchEvent(new Event("degreepath:request-context"));
    void send(message, language, share, context.current);
    setInvalid(false);
    setShare(false);
    setDraft("");
    messageBox.current?.focus();
  }
  const prompts = [
    { Icon: ListOrdered, text: l("Compare my finder results", "Compara mis resultados de búsqueda") },
    { Icon: SlidersHorizontal, text: l("Show evening classes", "Muestra clases por la tarde") },
    { Icon: BookOpen, text: l("How do I apply for an ePermit?", "¿Cómo solicito un ePermit?") },
  ];
  const close = () => dialog.current?.close();
  const service = model === "checking" ? l("Checking model settings…", "Consultando el modelo…") : model === "unknown" ?
    l("Model status unavailable. Built-in guidance is available.", "Estado del modelo desconocido. La guía integrada está disponible.") :
    model === null ? l("Built-in guidance · no model configured", "Guía integrada · sin modelo configurado") :
    model === "Gemini" ? l("Questions go to Google Gemini.", "Las preguntas se envían a Google Gemini.") :
    l("Questions go to local ", "Las preguntas se envían al modelo local ") + model + ".";
  return <>
    <dialog id="degreepath-copilot" className={styles.drawer} ref={dialog} aria-labelledby="copilot-title" lang={language}
      onKeyDown={trapTab} onClose={closed} onCancel={(event) => { event.preventDefault(); close(); }}
      onClick={(event) => {
        if (event.target !== dialog.current) return;
        const box = event.currentTarget.getBoundingClientRect();
        if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) close();
      }}>
      <header className={styles.header}>
        <div className={styles.identity}><span className={styles.mark}><Compass size={22} aria-hidden="true" /></span>
          <h2 id="copilot-title" tabIndex={-1} ref={title}>Degree Path Copilot</h2></div>
        <button type="button" className={styles.iconButton} onClick={close} aria-label={l("Close Copilot", "Cerrar Copilot")}><X aria-hidden="true" size={21} /></button>
      </header>
      <div className={styles.settings}><span className={styles.service}>{service}</span>
        <label className={styles.language}><Languages aria-hidden="true" size={16} />
          <select value={language} aria-label={l("Answer language", "Idioma de respuesta")} onChange={(event) => {
            const next = event.target.value === "es" ? "es" : "en";
            setLanguage(next);
            translateLast(next, context.current);
          }}>
            <option value="en" lang="en">English</option><option value="es" lang="es">Español</option>
          </select></label></div>
      <div className={styles.scroll} ref={conversation}>
        {!turns.length && <section className={styles.welcome}>
          {record && <PlanGreeting record={record} language={language} disabled={actions.checking || busy}
            onAsk={submit} onAction={(action) => void actions.apply(action, close)} />}
          <h3>{record ? l("Or ask me anything", "O pregúntame lo que quieras") : l("What would you like to work on?", "¿En qué quieres trabajar?")}</h3>
          <div className={styles.prompts}>{prompts.map(({ Icon, text }) => <button key={text} type="button" onClick={() => submit(text)}>
            <Icon aria-hidden="true" size={18} /><span>{text}</span><ChevronRight aria-hidden="true" size={16} /></button>)}</div>
          <details className={styles.references}><summary>{l("Official CUNY references", "Fuentes oficiales de CUNY")}</summary>
            {Object.values(sources).map((source) => <a href={source.url} key={source.url} target="_blank" rel="noopener noreferrer">{source.title}<ArrowUpRight size={14} aria-hidden="true" /></a>)}
          </details>
        </section>}
        <div role="log" aria-label={l("Conversation", "Conversación")} aria-live="polite" aria-relevant="additions text" className={styles.log}>
          {turns.map((turn) => <article key={turn.id} lang={turn.language} className={styles.turn}>
            <p className={styles.question}>{turn.question}</p>
            {turn.reply ? <>
              <Answer reply={turn.reply} disabled={actions.checking || busy} onAction={(action) => void actions.apply(action, close)} />
              {turn.id === turns.at(-1)?.id && <NextSteps question={turn.question} language={turn.language} record={record}
                disabled={actions.checking || busy} onAsk={submit} onAction={(action) => void actions.apply(action, close)} />}
            </> :
              <p className={styles.pending}>{turn.cancelled ? l("Request stopped.", "Solicitud detenida.") : l("Preparing an answer…", "Preparando una respuesta…")}</p>}
          </article>)}
        </div>
      </div>
      <form className={styles.composer} onSubmit={(event) => { event.preventDefault(); submit(draft); }}>
        {actions.issue && <p role="status" className={styles.issue}>{actions.issue}</p>}
        {actions.checking && <p role="status">{l("Checking the finder directory…", "Consultando el directorio…")}</p>}
        <label className={styles.share}><input type="checkbox" checked={share} onChange={(event) => setShare(event.target.checked)} />
          <span>{l("Include my finder and degree summaries with this question", "Incluir mis resúmenes de búsqueda y carrera con esta pregunta")}</span></label>
        <label htmlFor="copilot-question" className={styles.inputLabel}>{l("Your question", "Tu pregunta")}</label>
        <div className={styles.inputRow}><textarea id="copilot-question" ref={messageBox} rows={2} value={draft} maxLength={messageLimit}
          aria-invalid={invalid || undefined} aria-describedby={invalid ? "copilot-input-error" : undefined}
          onChange={(event) => { setDraft(event.target.value); setInvalid(false); }}
          onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); submit(draft); } }} />
          {busy ? <button type="button" className={styles.stop} onClick={stop}>{l("Stop", "Detener")}</button> :
            <button type="submit" className={styles.send} aria-label={l("Send question", "Enviar pregunta")} disabled={!draft.trim()}><ArrowUp aria-hidden="true" size={20} /></button>}
        </div>
        {invalid && <p id="copilot-input-error" role="alert" className={styles.issue}>{l("Enter a short question without personal identifiers or document text.", "Escribe una pregunta breve sin datos personales ni documentos.")}</p>}
      </form>
    </dialog>
    {!open && actions.undo && <div className={styles.toast} lang={language}>
      <span role="status">{actions.undo.filters ? l("Finder filters updated", "Filtros actualizados") : l("Workspace page opened", "Página abierta")}</span>
      <button type="button" onClick={actions.revert}><Undo2 size={15} aria-hidden="true" />{l("Undo", "Deshacer")}</button>
      <button type="button" onClick={actions.dismiss} aria-label={l("Dismiss", "Cerrar aviso")}><X size={16} aria-hidden="true" /></button>
    </div>}
  </>;
}
