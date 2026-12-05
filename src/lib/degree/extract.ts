import { coursePattern, MAX_EXCERPT, normalizeCode, validCredits, type DegreeCourse, type DegreeStatus } from "./record";

const cues: [DegreeStatus, RegExp][] = [
  ["unresolved", /\b(?:fall[\s-]?through(?: courses)?|additional courses taken|other courses|electives? (?:(?:courses|classes) )?not allowed|unresolved|pending|incomplete|needs? (?:review|confirmation)|withdrawn)\b/i],
  ["nonapplicable", /\b(?:non[- ]?applicable|not (?:applicable|counted|applied)|does not apply|insufficient(?: grades)?|non[- ]contributing(?: grades)?)\b/i],
  ["in-progress", /\b(?:in[- ]progress|currently (?:enrolled|registered)|I\/P|IP)\b/i],
  ["needed", /\b(?:still (?:needed|required)|not (?:yet )?(?:completed?|met)|remaining (?:courses|requirements)|needed)\b/i],
  ["transfer", /\b(?:accepted transfer(?: credits?)?|transfer(?:red)?(?: credits?| courses?)?|TR)\b/i],
  ["completed", /\b(?:completed|passed|requirements? met|complete)\b/i],
];
const gradeColumn = /\b(A[+-]?|B[+-]?|C[+-]?|D[+-]?|F|P|CR|NC|W|INC|IP|TR)\s+\(?(\d{1,2}(?:\.\d{1,2})?)\)?\s+(?:fall|spring|summer|winter)\s+\d{4}\b/i;
const labeledGrade = /\bgrade\s*[:=]?\s*(A[+-]?|B[+-]?|C[+-]?|D[+-]?|INC|IP|TR|NC|CR|P|F|W)(?![\w+-])/i;
const creditCue = /\b(?:\d{1,2}(?:\.\d{1,2})?\s*(?:credits?|units?|cr)\b|(?:credits?|units?)\s*[:=]\s*\d{1,2}(?:\.\d{1,2})?\b)/i;
const uncertainCredits = /(?:[-−]\s*\d+(?:\.\d+)?|\d+(?:\.\d+)?\s*(?:[-–—]|\bto\b|\bthrough\b)\s*\d+(?:\.\d+)?)\s*(?:credits?|units?|cr)\b|\b(?:credits?|units?)\s*[:=]\s*(?:[-−]\s*\d+(?:\.\d+)?|\d+(?:\.\d+)?\s*(?:[-–—]|\bto\b|\bthrough\b)\s*\d+(?:\.\d+)?)/i;
const uncertainCue = /[?]|\b(?:if|may|might|pending|possibly|never|not|awaiting|unless)\b/i;
const choiceRule = /\b(?:or|choose|select|through|except|one of)\b|@|\d\s*[-–:]\s*\d/i;
const prerequisiteStart = /\b(?:pre[- ]?req(?:uisite)?s?|co[- ]?requisites?)\s*:/i;
const identityLine = /\b(?:student\s*(?:name|id|number)|emplid|date of birth|advisor\s*:|e-?mail|social security)\b|[\w.+-]+@[\w.-]+\.\w+|\b\d{6,}\b/i;

function statusCues(line: string) {
  const found: { status: DegreeStatus; text: string }[] = [];
  for (const [status, pattern] of cues) {
    const match = pattern.exec(line);
    if (match) {
      found.push({ status, text: match[0] });
      // Do not match "complete" again inside "not complete".
      line = line.slice(0, match.index) + " " + line.slice(match.index + match[0].length);
    }
  }
  return found;
}

function courseTokens(line: string) {
  const matches = line.matchAll(new RegExp(String.raw`\b` + coursePattern + String.raw`(?![\w]|\.\d)`, "g"));
  return Array.from(matches).flatMap((match) => {
    if (/^(?:[ABCDFPW]|CR|NC|IP|TR|INC|NEEDED|COMPLETED|TRANSFER|STATUS|GRADE|TOTAL|EARNED|APPLIED)$/i.test(match[1])) return [];
    const code = normalizeCode(match[0]);
    return code ? [{ code, text: match[0] }] : [];
  });
}

function visibleGrade(line: string) {
  return gradeColumn.exec(line) ?? labeledGrade.exec(line);
}

function gradeStatus(grade: string | undefined): DegreeStatus {
  if (!grade) return "unresolved";
  if (/^IP$/i.test(grade)) return "in-progress";
  if (/^TR$/i.test(grade)) return "transfer";
  return "unresolved";
}

function readPrerequisites(tail: string): string[] | null {
  if (!tail || /^co/i.test(tail)) return null;
  const rule = tail.replace(prerequisiteStart, "").trim().replace(/[.;]$/, "");
  if (/^none$/i.test(rule)) return [];
  const entries = rule.split(/\s*(?:,|;|\band\b)\s*/i).map(normalizeCode);
  return entries.length <= 20 && entries.every((code): code is string => code !== null) ? entries : null;
}

/** Only academic tokens enter a draft. PDF titles, names, IDs and entire text lines stay out of storage. */
export function extractPage(lines: string[], page: number): DegreeCourse[] {
  const rows: DegreeCourse[] = [];
  let heading: ReturnType<typeof statusCues>[number] | undefined;
  for (const input of lines) {
    const line = input.replace(/\s+/g, " ").trim();
    if (!line) continue;
    if (identityLine.test(line)) { heading = undefined; continue; }
    const split = line.search(prerequisiteStart);
    const body = split < 0 ? line : line.slice(0, split);
    const rule = split < 0 ? "" : line.slice(split);
    const hits = statusCues(body);
    const tokens = courseTokens(body);
    const credit = creditCue.exec(body)?.[0];
    if (!tokens.length) {
      const electiveHeading = /^(?:fall[\s-]?through(?: courses)?|additional courses taken|other courses|electives? (?:(?:courses|classes) )?not allowed)\b/i.exec(body);
      if (electiveHeading) { heading = { status: "unresolved", text: electiveHeading[0] }; continue; }
      const title = body.replace(/\s*[:(].*$/, "").trim();
      if (hits.length === 1 && new RegExp("^(?:" + hits[0].text + ")(?: courses?| requirements?| credits?)?$", "i").test(title) &&
        !body.replace(title, "").replace(/(?:credits?|classes|courses)|[\s:().0-9]/gi, "")) {
        heading = hits[0];
        continue;
      }
      if (hits.some((hit) => hit.status === "needed") && (credit || /[:@]/.test(body))) {
        rows.push({
          code: "", credits: null, status: "unresolved", prerequisites: null,
          source: { kind: "pdf", page, snippet: [...hits.map((hit) => hit.text), credit].filter(Boolean).join(" … ") },
        });
      }
      if (!/^(?:(?:courses?|classes|title|description|grade|credits?|term|subject|number|repeat|status|applied|required|earned)|[\d.\s:])+$/i.test(body)) heading = undefined;
      continue;
    }
    const uncertainSection = heading?.status === "unresolved";
    const evidence = uncertainSection && heading ? [heading, ...hits] : hits.length ? hits : heading ? [heading] : [];
    const grade = visibleGrade(body);
    const column = gradeColumn.exec(body);
    const withoutCodes = tokens.reduce((text, course) => text.replace(course.text, " "), body);
    const range = uncertainCredits.exec(withoutCodes)?.[0];
    const isChoice = tokens.length > 1 || choiceRule.test(range ? body.replace(range, "") : body);
    const creditExcerpts = range ? [range] : [...withoutCodes.matchAll(new RegExp(creditCue.source, "gi"))].map((m) => m[0]);
    const amounts = new Set(creditExcerpts.map((c) => Number(c.match(/\d+(?:\.\d+)?/)![0])));
    if (column) amounts.add(Number(column[2]));
    const creditValue = !range && amounts.size === 1 ? [...amounts][0] : null;
    const prerequisites = readPrerequisites(rule);
    const qualifiers = hits.reduce((rest, hit) => rest.replace(hit.text, ""), body);
    const qualifier = uncertainCue.exec(qualifiers)?.[0];
    const disputedGrade = evidence[0]?.status === "completed" && /^(?:F|W|NC|INC)$/i.test(grade?.[1] ?? "");
    const excerpts = [
      ...evidence.map(({ text }) => text),
      tokens.map((token) => token.text).join(/\bor\b/i.test(body) ? " or " : " … "),
      qualifier, grade?.[0], ...creditExcerpts,
      rule ? [prerequisiteStart.exec(rule)?.[0], prerequisites?.join(", ") || (/:\s*none\b/i.test(rule) ? "None" : courseTokens(rule).map((token) => token.text).join(" … ")),
        rule.match(/\b(?:or|permission|placement|minimum grade)\b/i)?.[0]].filter(Boolean).join(" ") : "",
    ];
    rows.push({
      code: isChoice ? "" : tokens[0].code,
      status: isChoice || uncertainSection || qualifier || disputedGrade || evidence.length > 1 ? "unresolved" : evidence[0]?.status ?? gradeStatus(grade?.[1]),
      credits: !isChoice && validCredits(creditValue) ? creditValue : null,
      prerequisites,
      source: { kind: "pdf", page, snippet: excerpts.filter(Boolean).join(" … ").slice(0, MAX_EXCERPT) },
    });
  }
  return rows;
}

/** Rebuild the outgoing excerpt from allowlisted fields, even if the stored source note was edited. */
export function redactedCourseLine(row: Pick<DegreeCourse, "code" | "source">): string | null {
  const code = normalizeCode(row.code);
  if (!code || row.source.kind !== "pdf") return null;
  const excerpt = row.source.snippet.replace(/[\w.+-]+@[\w.-]+\.\w+/g, " ").split(prerequisiteStart, 1)[0];
  const tokens = courseTokens(excerpt);
  if (tokens.length !== 1 || tokens[0].code !== code || choiceRule.test(excerpt) || uncertainCredits.test(excerpt)) return null;
  const body = excerpt.replace(tokens[0].text, " ");
  const cues = statusCues(body).map(({ text }) => text);
  const qualifier = uncertainCue.exec(cues.reduce((rest, cue) => rest.replace(cue, ""), body))?.[0];
  const grade = visibleGrade(body);
  const column = gradeColumn.exec(body);
  const credits = [...body.matchAll(new RegExp(creditCue.source, "gi"))].map((m) => m[0]);
  if (!credits.length && column) credits.push(column[2] + " credits");
  return [code, ...cues, qualifier, grade && "Grade " + grade[1], ...credits].filter(Boolean).join(" | ").slice(0, 160);
}
