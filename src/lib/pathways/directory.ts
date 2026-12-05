import { load } from "cheerio";

export interface TransferPath {
  home: string;
  from: string;
  college: string;
  to: string;
  url: string;
  conditions?: string;
}

export const bmccDirectory = "https://www.bmcc.cuny.edu/academics/advisement/transfer-information/articulation-agreements/";
export const reviewedSourcesDate = "2026-12-05";
export const publishedPaths: TransferPath[] = [
  {
    home: "LaGuardia Community College", from: "Computer Science (AS)",
    college: "Queens College", to: "Computer Science (BA or BS)",
    url: "https://www.laguardia.edu/wp-content/uploads/2024/04/queens-college-computer-science-articulation-agreement.pdf",
    conditions: "The agreement specifies a minimum overall GPA and grades in major, math, and composition courses. Review its course table with an advisor.",
  },
  {
    home: "Queensborough Community College", from: "Science for Forensic Science (AS)",
    college: "John Jay College of Criminal Justice", to: "Forensic Science (BS)",
    url: "https://www.qcc.cuny.edu/academics/degree-programs/science-for-forensics.html",
    conditions: "Queensborough publishes this as a dual/joint program. Confirm your program enrollment and completion requirements.",
  },
];

export function parseBmccPaths(html: string): TransferPath[] {
  const $ = load(html);
  const tidy = (value: string) => value.replace(/\s+/g, " ").trim();
  const table = $("table").filter((_, t) =>
    ["BMCC Program", "Transfer Institution", "Transfer Program"].every((label, i) =>
      tidy($(t).find("tr").first().children().eq(i).text()) === label,
    ),
  ).first();
  if (!table.length) throw Error("BMCC program table unavailable");
  const rows: TransferPath[] = [];
  const seen = new Set<string>();
  table.find("tr").each((_, tr) => {
    const cells = $(tr).children("td");
    if (cells.length !== 3) return;
    const from = tidy(cells.eq(0).text());
    const institution = tidy(cells.eq(1).text());
    const to = tidy(cells.eq(2).text());
    if (!from || !to || !(/^CUNY\s/i.test(institution) || institution === "New York City College of Technology")) return;
    const college = institution.replace(/^CUNY\s+/i, "");
    let url = bmccDirectory;
    const href = cells.eq(0).find("a[href]").first().attr("href");
    if (href) {
      try {
        const candidate = new URL(href, bmccDirectory);
        if (candidate.origin === new URL(bmccDirectory).origin) url = candidate.href;
      } catch { /* The directory itself remains the source for this row. */ }
    }
    const key = JSON.stringify([from, college, to]);
    if (seen.has(key)) return;
    seen.add(key);
    rows.push({ home: "Borough of Manhattan Community College", from, college, to, url });
  });
  if (!rows.length) throw Error("No readable CUNY agreements");
  return rows;
}

interface DirectoryObservation { paths: TransferPath[]; checkedAt: string }
let cache: { until: number; result: Promise<DirectoryObservation> } | undefined;

async function readDirectory(): Promise<DirectoryObservation> {
  const response = await fetch(bmccDirectory, { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(10_000) });
  if (!response.ok || !response.body) throw Error("BMCC directory unavailable");
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > 2_000_000) {
      await reader.cancel();
      throw Error("BMCC directory larger than expected");
    }
    chunks.push(value);
  }
  return { paths: parseBmccPaths(Buffer.concat(chunks).toString("utf8")), checkedAt: new Date().toISOString() };
}

export function getBmccPaths(): Promise<DirectoryObservation> {
  if (cache && cache.until > Date.now()) return cache.result;
  const result = readDirectory().catch(error => {
    if (cache?.result === result) cache = undefined;
    throw error;
  });
  cache = { until: Date.now() + 3_600_000, result };
  return result;
}
