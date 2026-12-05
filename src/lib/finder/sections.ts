import type { SavedSection } from "../cuny/saved";
import type { CunySection } from "../cuny/types";
import { compactCode, jobKey, type FinderRow, type MappedCourse, type Mapping, type Reports, type RouteEstimate, type SubjectJob } from "./types";

function jobsFor(mapping: Mapping, term: string): SubjectJob[] {
  if (!mapping.listed) return [];
  return mapping.host.subjectIds.filter((id) => /^[A-Z0-9& -]{1,16}$/.test(id))
    .map((subject) => ({ college: mapping.host.collegeId, term, subject }));
}

function distinctJobs(jobs: SubjectJob[]) {
  return [...new Map(jobs.map((job) => [jobKey(job), job])).values()];
}

export function subjectJobs(data: MappedCourse, saved: SavedSection[], limit: number) {
  const hostJobs = distinctJobs(data.mappings.flatMap((mapping) => jobsFor(mapping, data.term.id)));
  const planJobs = saved.filter((item) => item.termId === data.term.id)
    .map((item) => ({ college: item.collegeId, term: item.termId, subject: item.subjectId }));
  return { total: hostJobs.length, active: distinctJobs([...planJobs, ...hostJobs.slice(0, limit)]) };
}

/** A subject is fetched once per host and term, even when several rules or saved classes use it. */
export async function checkSubjects(
  jobs: SubjectJob[],
  signal: AbortSignal,
  check: (job: SubjectJob) => Promise<void>,
) {
  // A route change or an immediately disposed React mount can cancel the entire batch before the first request.
  await Promise.resolve();
  let next = 0;
  const worker = async () => {
    while (!signal.aborted && next < jobs.length) {
      const job = jobs[next++];
      await check(job);
    }
  };
  await Promise.all(Array.from({ length: Math.min(3, jobs.length) }, worker));
}

export function savedSchedule(references: SavedSection[], term: string, reports: Reports) {
  const sections: CunySection[] = [];
  const missing: SavedSection[] = [];
  for (const item of references.filter((s) => s.termId === term)) {
    const report = reports[jobKey({ college: item.collegeId, term, subject: item.subjectId })];
    const section = report?.ok && report.sections.find((s) => s.collegeId === item.collegeId
      && s.termId === term && s.classNumber === item.classNumber);
    if (section) sections.push(section);
    else missing.push(item);
  }
  return { sections, missing };
}

export function sectionRows(data: MappedCourse, reports: Reports, routes: Record<string, RouteEstimate | null>) {
  const rows = new Map<string, FinderRow>();
  for (const mapping of data.mappings) {
    const codes = new Set(mapping.host.courseCodes.map(compactCode));
    for (const job of jobsFor(mapping, data.term.id)) {
      const report = reports[jobKey(job)];
      if (!report?.ok) continue;
      for (const section of report.sections) {
        if (section.collegeId !== job.college || section.termId !== job.term || !codes.has(compactCode(section.courseCode))) continue;
        const existing = rows.get(section.id);
        if (existing) {
          if (!existing.mappings.includes(mapping)) existing.mappings.push(mapping);
        } else {
          rows.set(section.id, { section, subject: job.subject, mappings: [mapping], route: routes[job.college] ?? null });
        }
      }
    }
  }
  return [...rows.values()];
}

export function coverage(mapping: Mapping, term: string, reports: Reports, active: Set<string>) {
  if (!mapping.listed) return ["Host college unavailable in the Global Search directory."];
  const jobs = jobsFor(mapping, term);
  if (!jobs.length) return ["Global Search subject identifier unavailable."];
  const codes = new Set(mapping.host.courseCodes.map(compactCode));
  return jobs.map((job) => {
    const key = jobKey(job);
    const report = reports[key];
    if (!report) return `${job.subject} · ${active.has(key) ? "Checking sections…" : "Waiting for the next batch."}`;
    if (!report.ok) return `${job.subject} · Official section lookup unavailable. Retry this source check.`;
    const count = report.sections.filter((s) => s.collegeId === job.college && s.termId === job.term && codes.has(compactCode(s.courseCode))).length;
    return `${job.subject} · ${count ? `${count} listed section${count === 1 ? "" : "s"}` : "No listed section for the mapped course in this semester"}. Checked ${checkedTime(report.checkedAt)}.`;
  });
}

export function checkedTime(iso: string) {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York", month: "short", day: "numeric", year: "numeric",
    hour: "numeric", minute: "2-digit", timeZoneName: "short",
  }).format(new Date(iso));
}
