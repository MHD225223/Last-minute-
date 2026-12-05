"use client";

import { useEffect, useState, useSyncExternalStore, type FormEvent } from "react";
import { BookOpen, Check, LockKeyhole, NotebookPen, Pencil, Plus, Sparkles } from "lucide-react";
import { publishReviewedContext, readReviewedRecord, setReviewedRecord } from "@/lib/degree/overview";
import { degreeTermLabel } from "@/lib/degree/plan";
import { emptyProfile, MAX_COURSES, reviewRecord, toDraft, type DraftCourse, type ReviewedRecord } from "@/lib/degree/record";
import { sampleRecord } from "@/lib/degree/sample";
import { canApplyAuditChange, type DegreeDirectory } from "@/lib/degree/requests";
import { AdvisorPlan, ReviewedCourses } from "./AdvisorPlan";
import { AuditOrganizer } from "./AuditOrganizer";
import { CourseEditor } from "./CourseEditor";
import { ProfileFields } from "./ProfileFields";
import { UploadPanel } from "./UploadPanel";

const subscribe = () => () => {};
const browserSnapshot = () => true;
const serverSnapshot = () => false;

export function DegreeWorkspace() {
  const ready = useSyncExternalStore(subscribe, browserSnapshot, serverSnapshot);
  if (!ready) return <p role="status" className="notice">Opening your academic record…</p>;
  return <RecordWorkspace saved={readReviewedRecord()} />;
}

function focusAfterRender(id: string) {
  requestAnimationFrame(() => document.getElementById(id)?.focus());
}

function RecordWorkspace({ saved }: { saved: ReviewedRecord | null }) {
  const [reviewed, setReviewed] = useState(saved);
  const [profile, setProfile] = useState(saved?.profile ?? emptyProfile);
  const [directory, setDirectory] = useState<DegreeDirectory | null>(null);
  const [rows, setRows] = useState<DraftCourse[]>(() => saved?.courses.map(toDraft) ?? []);
  const [checked, setChecked] = useState(false);
  const [reading, setReading] = useState(false);
  const [generation, setGeneration] = useState(0);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    publishReviewedContext();
    const anchor = window.location.hash.slice(1);
    if (anchor === "upload" || anchor === "manual") document.getElementById(anchor)?.scrollIntoView();
  }, []);

  function invalidate() {
    const erased = reviewed ? setReviewedRecord(null) : true;
    if (reviewed) setReviewed(null);
    setChecked(false);
    setError("");
    setMessage(erased ? "" : "Your browser blocked tab storage. Close this tab to end the previous session.");
  }
  function add() {
    if (rows.length >= MAX_COURSES) return;
    const row = toDraft();
    invalidate();
    setRows((current) => [...current, row]);
    focusAfterRender("degree-code-" + row.key);
  }
  function clear() {
    const erased = setReviewedRecord(null);
    setReviewed(null);
    setProfile(emptyProfile);
    setRows([]);
    setGeneration((current) => current + 1);
    setReading(false);
    setChecked(false);
    setError("");
    setMessage(erased ? "Your record and draft have been cleared from this tab."
      : "The in-memory record was cleared. Your browser blocked tab storage. Close this tab to end its session.");
    focusAfterRender("degree-manual-action");
  }
  function loadSample() {
    const record = sampleRecord();
    const stored = setReviewedRecord(record);
    setReviewed(record);
    setProfile(record.profile);
    setRows(record.courses.map(toDraft));
    setError("");
    setMessage((stored ? "Loaded a fictional sample record." : "Loaded a fictional sample record until you reload.") +
      " Use Clear record to start your own.");
    focusAfterRender("degree-plan");
  }
  function confirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!checked || reading) return;
    try {
      const college = directory?.colleges.find((c) => c.name.toLowerCase() === profile.college.trim().toLowerCase());
      const startTerm = degreeTermLabel(profile.term, 0).toLowerCase();
      const term = profile.term.trim() ? directory?.terms.find(t => degreeTermLabel(t.name, 0).toLowerCase() === startTerm) : undefined;
      const record = reviewRecord({
        ...profile, college: college?.name ?? profile.college, collegeId: college?.id ?? profile.collegeId,
        term: term?.name ?? profile.term, termId: term?.id ?? profile.termId,
      }, rows);
      const stored = setReviewedRecord(record);
      setReviewed(record);
      setProfile(record.profile);
      setMessage(stored ? "Your reviewed record is saved in this tab."
        : "Your browser blocked tab storage. This reviewed plan is available until you reload.");
      setError("");
      focusAfterRender("degree-plan");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Check the academic fields and try again.");
    }
  }
  const hasContent = Boolean(rows.length || reading || profile.major || profile.college || profile.term || profile.load !== null);
  return (
    <>
      {reviewed && <AdvisorPlan record={reviewed} publishedTerms={directory?.terms ?? []} onApplyOrder={(next) => {
        const saved = setReviewedRecord(next);
        setReviewed(next);
        setRows(next.courses.map(toDraft));
        setMessage("");
        return saved;
      }} />}
      <div className="degree-intake degree-no-print">
        <UploadPanel key={generation} count={rows.length} busy={reading} onBusy={setReading} onRead={(courses) => {
          invalidate();
          setRows((current) => [...current, ...courses.map(toDraft)]);
        }} />
        <section id="manual" className="panel degree-intake-card degree-manual" aria-labelledby="degree-manual-title">
          <NotebookPen className="degree-intake-icon" aria-hidden="true" />
          <h2 id="degree-manual-title">{reviewed ? "Update your record" : "Enter courses manually"}</h2>
          <p>{reviewed ? "Editing returns your entries to a draft. Confirm the record again to update your plan." : "Add courses and unfinished requirements from your audit, transcript, or advisor’s notes."}</p>
          <button type="button" id="degree-manual-action" className="secondary degree-icon-button"
            disabled={reading || (!reviewed && rows.length >= MAX_COURSES)} onClick={() => {
              if (reviewed) { invalidate(); focusAfterRender("degree-code-" + rows[0].key); }
              else add();
            }}>
            {reviewed ? <Pencil size={16} aria-hidden="true" /> : <Plus size={17} aria-hidden="true" />}
            {reviewed ? "Edit reviewed record" : "Add a course"}
          </button>
        </section>
        {!reviewed && !rows.length && !reading && <section className="panel degree-intake-card degree-sample" aria-labelledby="degree-sample-title">
          <Sparkles className="degree-intake-icon" aria-hidden="true" />
          <h2 id="degree-sample-title">See it with a sample record</h2>
          <p>Load a fictional BMCC Computer Science student to see a semester plan, credits that may not count, and transfer paths.</p>
          <button type="button" className="secondary degree-icon-button" onClick={loadSample}>
            <Sparkles size={16} aria-hidden="true" /> Try a sample record
          </button>
        </section>}
      </div>
      {reviewed ? <ReviewedCourses record={reviewed} /> :
        <form autoComplete="off" onSubmit={confirm} className="degree-no-print">
          <fieldset disabled={reading} className="degree-form-body">
            <legend className="degree-sr-only">Academic record draft</legend>
            <ProfileFields key={generation} profile={profile} directory={directory} setDirectory={setDirectory}
              onChange={(next) => { invalidate(); setProfile(next); }} />
            {rows.length > 0 && <section className="panel degree-review" aria-labelledby="degree-review-title">
              <div className="degree-section-head">
                <h2 id="degree-review-title">Review your entries</h2>
                <span className="muted">{rows.length} {rows.length === 1 ? "entry" : "entries"}</span>
              </div>
              <p id="degree-prereq-help" className="degree-help">
                Check each status against your record. Enter required prerequisite codes separated by commas, or “none” if confirmed. Leave unknown fields blank.
              </p>
              {rows.map((row, i) => <CourseEditor key={row.key} row={row} number={i + 1}
                onChange={(next) => { invalidate(); setRows((current) => current.map((r) => r.key === next.key ? next : r)); }}
                onRemove={() => {
                  invalidate();
                  setRows((current) => current.filter((r) => r.key !== row.key));
                  const neighbor = rows[i + 1] ?? rows[i - 1];
                  focusAfterRender(neighbor ? "degree-code-" + neighbor.key : "degree-manual-action");
                }} />)}
              <button type="button" className="degree-text-button" disabled={rows.length >= MAX_COURSES} onClick={add}>
                <Plus size={16} aria-hidden="true" /> Add another entry
              </button>
              {!reading && <AuditOrganizer rows={rows} onApply={(suggestions) => {
                invalidate();
                setRows((current) => current.map((row) => {
                  const item = suggestions.find((s) => s.row === row);
                  return item && canApplyAuditChange(row, item) ? { ...row, status: item.status, credits: item.credits } : row;
                }));
              }} />}
              <div className="degree-confirm">
                <label className="degree-check"><input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} />
                  <span>I reviewed these academic entries and their sources.</span></label>
                {error && <p className="warning" role="alert">{error}</p>}
                <button className="degree-icon-button" disabled={!checked || reading} type="submit">
                  <Check size={17} aria-hidden="true" /> Confirm record and plan
                </button>
              </div>
            </section>}
          </fieldset>
        </form>}
      <div className="degree-privacy degree-no-print">
        <LockKeyhole size={18} aria-hidden="true" />
        <p>Only reviewed academic fields and source notes are saved in this tab’s session. Draft edits are lost on refresh.</p>
        {hasContent && <button type="button" className="degree-text-button" onClick={clear}>Clear record</button>}
      </div>
      <p className="degree-feedback degree-no-print" role="status">{message}</p>
      <a href="https://www.qc.cuny.edu/registrar/degreeworks/" target="_blank" rel="noreferrer" className="degree-guide degree-no-print">
        <BookOpen size={16} aria-hidden="true" /> DegreeWorks guide from Queens College
      </a>
    </>
  );
}
