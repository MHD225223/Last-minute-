import { load } from "cheerio";
import { parseDirectory, parseSections, parseSubjects, SOURCE } from "./parser";

const cache = new Map<string, { until: number; value: Promise<unknown> }>();
function cached<T>(
  key: string,
  ttl: number,
  loader: () => Promise<T>,
): Promise<T> {
  const existing = cache.get(key);
  if (existing && existing.until > Date.now())
    return existing.value as Promise<T>;
  if (cache.size >= 100) cache.delete(cache.keys().next().value!);
  const value = loader().catch((error) => {
    if (cache.get(key)?.value === value) cache.delete(key);
    throw error;
  });
  cache.set(key, { until: Date.now() + ttl, value });
  return value;
}

class PublicSearchSession {
  private cookies = new Map<string, string>();
  async request(
    path: "search.jsp" | "CFSearchToolController",
    body?: URLSearchParams,
  ) {
    const response = await fetch(SOURCE + path, {
      method: body ? "POST" : "GET",
      headers: {
        ...(body
          ? { "content-type": "application/x-www-form-urlencoded" }
          : {}),
        cookie: [...this.cookies].map(([k, v]) => `${k}=${v}`).join("; "),
      },
      body,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(20000),
    });
    if (
      !response.ok ||
      !response.headers.get("content-type")?.includes("text/html")
    )
      throw new Error(
        "The official class search is unavailable. Please try again later.",
      );
    for (const cookie of response.headers.getSetCookie()) {
      const pair = cookie.split(";")[0];
      const split = pair.indexOf("=");
      this.cookies.set(pair.slice(0, split), pair.slice(split + 1));
    }
    const reader = response.body?.getReader();
    if (!reader) throw new Error("The source returned no page.");
    let total = 0;
    const chunks: Uint8Array[] = [];
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      total += chunk.value.byteLength;
      if (total > 2_000_000) {
        await reader.cancel();
        throw new Error(
          "The source returned too many results. Narrow your subject search.",
        );
      }
      chunks.push(chunk.value);
    }
    return Buffer.concat(chunks).toString("utf8");
  }
}

/** Read live choices from the actual source form; never hardcode academic term IDs. */
export function getDirectory() {
  return cached("directory", 15 * 60_000, async () => {
    const session = new PublicSearchSession();
    return {
      ...parseDirectory(await session.request("search.jsp")),
      sourceUrl: SOURCE + "search.jsp",
      checkedAt: new Date().toISOString(),
    };
  });
}

async function criteria(collegeId: string, termId: string) {
  const directory = await getDirectory();
  const college = directory.colleges.find((c) => c.id === collegeId);
  const term = directory.terms.find((t) => t.id === termId);
  if (!college || !term)
    throw new Error("Choose a college and semester currently listed by CUNY.");
  const session = new PublicSearchSession();
  await session.request("search.jsp");
  const html = await session.request(
    "CFSearchToolController",
    new URLSearchParams({
      inst_selection: college.id,
      selectedInstName: college.name,
      term_value: term.id,
      selectedTermName: term.name,
      next_btn: "Next",
    }),
  );
  return { session, html, college, term };
}

export function getSubjects(collegeId: string, termId: string) {
  return cached(`subjects:${collegeId}:${termId}`, 15 * 60_000, async () => {
    const { html } = await criteria(collegeId, termId);
    return parseSubjects(html);
  });
}

export function getSections(
  collegeId: string,
  termId: string,
  subjectId: string,
) {
  if (
    !/^[A-Z0-9]{1,8}$/.test(collegeId) ||
    !/^\d{4}$/.test(termId) ||
    !/^[A-Z0-9& -]{1,16}$/.test(subjectId)
  )
    throw new Error("Invalid course search filters.");
  return cached(
    `sections:${collegeId}:${termId}:${subjectId}`,
    2 * 60_000,
    async () => {
      const { session, html, college, term } = await criteria(
        collegeId,
        termId,
      );
      const subjects = parseSubjects(html);
      const subject = subjects.find((s) => s.id === subjectId);
      if (!subject)
        throw new Error(
          "Choose a subject currently listed for this college and semester.",
        );
      const $ = load(html);
      const body = new URLSearchParams();
      // Reproduce successful native form controls. Empty checkboxes are not successful controls.
      $("form input[name]").each((_, input) => {
        const type = ($(input).attr("type") ?? "text").toLowerCase();
        if (["submit", "button", "reset", "checkbox", "radio"].includes(type))
          return;
        body.set($(input).attr("name")!, $(input).attr("value") ?? "");
      });
      $("form select[name]").each((_, select) => {
        body.set($(select).attr("name")!, String($(select).val() ?? ""));
      });
      body.set("subject_name", subject.id);
      body.set("selectedSubjectName", subject.name);
      body.set("courseCareer", "UGRD");
      body.set("selectedCCareerName", "Undergraduate");
      body.set("search_btn_search", "Search");
      const results = await session.request("CFSearchToolController", body);
      const checkedAt = new Date().toISOString();
      return {
        sections: parseSections(
          results,
          {
            collegeId: college.id,
            collegeName: college.name,
            termId: term.id,
            termName: term.name,
          },
          checkedAt,
        ),
        checkedAt,
        subjectName: subject.name,
        sourceUrl: SOURCE + "search.jsp",
      };
    },
  );
}
