import { rootCertificates } from "node:tls";
import { load } from "cheerio";
import { Agent, fetch } from "undici";
import { SECTIGO_OV_R36 } from "./certificates";
import { parseIncomingRules } from "./transfer-parser";
// Trust Node's roots plus the intermediate that explorer.cuny.edu leaves out of its chain.
const explorer = new Agent({ connect: { ca: [...rootCertificates, SECTIGO_OV_R36] } });
const BASE = "https://explorer.cuny.edu/";
const stored = new Map<string, { until: number; value: Promise<unknown> }>();
async function cached<T>(key: string, loader: () => Promise<T>): Promise<T> {
  const entry = stored.get(key);
  if (entry && entry.until > Date.now()) return entry.value as Promise<T>;
  if (stored.size >= 100) stored.delete(stored.keys().next().value!);
  const value = loader().catch((error) => {
    if (stored.get(key)?.value === value) stored.delete(key);
    throw error;
  });
  stored.set(key, { until: Date.now() + 15 * 60_000, value });
  return value;
}
async function source(path: string, body?: URLSearchParams) {
  const response = await fetch(BASE + path, {
    method: body ? "POST" : "GET",
    headers: body
      ? { "content-type": "application/x-www-form-urlencoded" }
      : undefined,
    body,
    redirect: "error",
    signal: AbortSignal.timeout(20000),
    dispatcher: explorer,
  });
  if (!response.ok) throw new Error("Transfer Explorer is unavailable.");
  const reader = response.body?.getReader();
  if (!reader) throw new Error("Transfer Explorer returned no data.");
  let total = 0;
  const chunks: Uint8Array[] = [];
  while (true) {
    const item = await reader.read();
    if (item.done) break;
    total += item.value.length;
    if (total > 2_000_000) {
      await reader.cancel();
      throw new Error("The source response is too large.");
    }
    chunks.push(item.value);
  }
  return Buffer.concat(chunks).toString("utf8");
}
export function getTransferColleges() {
  return cached("colleges", async () => {
    const $ = load(await source("course-transfer"));
    const colleges = $("#college option")
      .toArray()
      .flatMap((el) => {
        const id = $(el).attr("value");
        return id ? [{ id, name: $(el).text().trim() }] : [];
      });
    if (!colleges.length)
      throw new Error("The transfer college directory could not be read.");
    return colleges;
  });
}
async function validCollege(college: string) {
  if (!(await getTransferColleges()).some((c) => c.id === college))
    throw new Error("Choose a college listed in Transfer Explorer.");
}
export function getTransferSubjects(college: string) {
  return cached(`subjects:${college}`, async () => {
    await validCollege(college);
    const response: unknown = JSON.parse(
      await source(
        "ajax/college_disciplines",
        new URLSearchParams({ college }),
      ),
    );
    if (
      !response ||
      typeof response !== "object" ||
      !("data" in response) ||
      !Array.isArray(response.data)
    )
      throw new Error("The subject directory could not be read.");
    return response.data.flatMap((row) =>
      typeof row.SUBJECT === "string" &&
      typeof row.DESCR === "string" &&
      Number(row.TOTAL) > 0
        ? [{ id: row.SUBJECT, name: row.DESCR }]
        : [],
    );
  });
}
export function getTransferCourses(college: string, subject: string) {
  return cached(`courses:${college}:${subject}`, async () => {
    if (!(await getTransferSubjects(college)).some((s) => s.id === subject))
      throw new Error("Choose a listed course subject.");
    const response: unknown = JSON.parse(
      await source(
        "ajax/college_courses_by_subjects",
        new URLSearchParams({
          college,
          "subjects[]": subject,
          status: "active",
          recentlyoffered: "1",
        }),
      ),
    );
    if (
      !response ||
      typeof response !== "object" ||
      !("data" in response) ||
      !Array.isArray(response.data)
    )
      throw new Error("The source course list could not be read.");
    return response.data.map((row) => {
      if (
        row.COLLEGEID !== college ||
        typeof row.COURSEID !== "string" ||
        !/^\d+$/.test(row.COURSEID) ||
        typeof row.OFFERNBR !== "string" ||
        !/^\d+$/.test(row.OFFERNBR) ||
        typeof row.SUBJECT !== "string" ||
        typeof row.CATALOG_NBR !== "string" ||
        typeof row.TITLE !== "string"
      )
        throw new Error("An upstream course record is incomplete.");
      return {
        id: `${row.COURSEID}/${row.OFFERNBR}`,
        code: `${row.SUBJECT} ${row.CATALOG_NBR.trim()}`,
        title: row.TITLE,
      };
    });
  });
}
export async function getIncomingRules(
  college: string,
  subject: string,
  course: string,
) {
  const chosen = (await getTransferCourses(college, subject)).find(
    (c) => c.id === course,
  );
  if (!chosen) throw new Error("Choose a listed home course.");
  return cached(`incoming:${college}:${course}`, async () => {
    const path = `receiving-course/${chosen.id}`;
    const html = await source(path);
    return {
      course: chosen,
      rules: parseIncomingRules(html, college),
      sourceUrl: BASE + path,
      checkedAt: new Date().toISOString(),
      effectiveDates: null,
    };
  });
}
