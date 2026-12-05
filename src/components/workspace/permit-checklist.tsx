"use client";
import { useState, useSyncExternalStore } from "react";

const steps = [
  ["Confirm the degree requirement", "Ask your home college how the host course applies to your program, including any grade or residency conditions."],
  ["Check the transfer rule and section", "Match the host course to your home course and verify the semester, class number, seat status, and registration dates."],
  ["File the request in CUNYfirst", "Complete a separate ePermit request for each equivalent course. Keep a copy of the request for your records."],
  ["Check your college’s decision", "Follow the request status in CUNYfirst and read any instructions from your home and host colleges."],
  ["Register with the host college", "Use the host registration appointment and confirm enrollment in the intended section."],
];
const key = "degreepath-permit-checklist-v1";
function snapshot() {
  try { return sessionStorage.getItem(key) ?? "[]"; } catch { return "[]"; }
}
function subscribe(notify: () => void) {
  window.addEventListener("degreepath:permit", notify);
  return () => window.removeEventListener("degreepath:permit", notify);
}
function decode(raw: string): number[] {
  try {
    const old: unknown = JSON.parse(raw);
    return Array.isArray(old) ? [...new Set(old.filter((n): n is number => Number.isInteger(n) && n >= 0 && n < steps.length))] : [];
  } catch { return []; }
}
export function PermitChecklist() {
  const [temporary, setTemporary] = useState<string | null>(null);
  const saved = useSyncExternalStore(subscribe, snapshot, () => "[]");
  const checked = decode(temporary ?? saved);
  function change(next: number[]) {
    const raw = JSON.stringify(next);
    try { sessionStorage.setItem(key, raw); setTemporary(null); }
    catch { setTemporary(raw); }
    window.dispatchEvent(new Event("degreepath:permit"));
  }
  return <section className="panel"><h2>My request checklist</h2><p className="muted">Self-reported progress for this tab · {checked.length} of {steps.length} steps checked</p>
    <div className="guide-checks">{steps.map(([title,description],i) => <label className="guide-row" key={title}><input type="checkbox" checked={checked.includes(i)} onChange={e => change(e.target.checked ? [...checked,i] : checked.filter(n => n !== i))} /><span><strong>{title}</strong><small>{description}</small></span></label>)}</div>
    <a className="button" href="https://home.cunyfirst.cuny.edu/">Open CUNYfirst</a>
    {temporary !== null && <p className="notice" role="status">Progress is available until you leave this page.</p>}
  </section>;
}
