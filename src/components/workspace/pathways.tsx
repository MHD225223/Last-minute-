"use client";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowRight, ArrowUpRight, Route } from "lucide-react";
import type { TransferPath } from "@/lib/pathways/directory";
import { useReviewedRecord } from "./use-reviewed-record";

const bmccSource = "https://www.bmcc.cuny.edu/academics/advisement/transfer-information/articulation-agreements/";
export function PathwayBrowser({ paths, observedAt, reviewed }: { paths: TransferPath[]; observedAt: string | null; reviewed: string }) {
  const [home, setHome] = useState("");
  const initialProgram = useSearchParams().get("program")?.slice(0, 100) ?? "";
  const [program, setProgram] = useState(initialProgram);
  const [limit, setLimit] = useState(8);
  const recordMajor = useReviewedRecord()?.profile.major ?? "";
  const homes = [...new Set(paths.map(p => p.home))].sort();
  const words = program.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const matches = paths.filter(p => (!home || p.home === home) && words.every(word => [p.from,p.to,p.college].join(" ").toLowerCase().includes(word)));
  return <>
    <section className="panel pathway-form" aria-label="Filter transfer pathways">
      <label>Current college<select value={home} onChange={e => { setHome(e.target.value); setLimit(8); }}><option value="">All listed colleges</option>{homes.map(name => <option key={name}>{name}</option>)}</select></label>
      <label>Program or senior college<input type="search" placeholder="e.g. Computer Science or Queens College" value={program} onChange={e => { setProgram(e.target.value); setLimit(8); }} /></label>
      {recordMajor && <button type="button" className="secondary" onClick={() => { setProgram(recordMajor); setLimit(8); }}>Use my reviewed major</button>}
    </section>
    <p className="notice">BMCC agreements {observedAt ? "checked " + new Date(observedAt).toLocaleDateString("en-US", { timeZone: "America/New_York" }) : "are temporarily unavailable"}. LaGuardia and Queensborough sources reviewed {reviewed}. <a href={bmccSource}>BMCC directory</a></p>
    <div className="resource-section-title"><h2>Program agreements</h2><span aria-live="polite">{matches.length} {matches.length === 1 ? "pathway" : "pathways"}</span></div>
    {!matches.length && <div className="panel"><h3>No matching published pathways in this directory</h3><p>Try a broader major or compare programs directly in CUNY Transfer Explorer.</p></div>}
    <div className="pathway-list">{matches.slice(0,limit).map(p => <article className="panel pathway-card" key={[p.home,p.from,p.college,p.to].join("|")}>
      <div className="academic-route"><div><small>{p.home}</small><h3>{p.from}</h3></div><ArrowRight size={19} aria-hidden="true" /><div><small>{p.college}</small><h3>{p.to}</h3></div></div>
      {p.conditions && <p className="muted">{p.conditions}</p>}
      <a className="source-link" href={p.url}>View program agreement <ArrowUpRight size={14} aria-hidden="true" /></a>
    </article>)}</div>
    {matches.length > limit && <button type="button" className="secondary" onClick={() => setLimit(n => n + 12)}>Show more pathways</button>}
    <section className="panel onward-panel"><Route size={23} aria-hidden="true" /><div><h2>Check how your own credits apply</h2><p>Use DegreeWorks Transfer What-If with your transcript. An advisor at the receiving college can confirm the major requirements, grades, and catalog year.</p><div className="source-links"><a href="https://www.cuny.edu/about/administration/offices/cis/degreeworks/">DegreeWorks Transfer What-If</a><a href="https://explorer.cuny.edu/programcomparison">Compare CUNY programs</a></div></div></section>
  </>;
}
