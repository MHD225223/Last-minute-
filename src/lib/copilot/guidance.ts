import { readFilters } from "./actions";
import { type Action, type ChatReply, type ChatRequest, type FallbackReason, type FinderFilters, type Provider } from "./contracts";
import { compareSections, makeEvidence } from "./evidence";

export const fold = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export function asksForAction(message: string) {
  const text = fold(message);
  if (/\b(why|explain|how do i|how does|como (?:se|puedo)|explica|por que)\b/.test(text)) return false;
  if (/\b(do not|don't|without changing|no (?:cambies|apliques|filtres))\b/.test(text)) return false;
  return /\b(show|find|filter|switch|search|apply|open|take me|go to|only|set|clear|remove|look for|busca(?:me|r)?|muestra(?:me)?|filtra(?:r)?|aplica(?:r)?|abre|abrir|lleva(?:me)?|solo|quita|borra|elimina)\b/.test(text);
}

export function suggestedAction(request: ChatRequest): Action | undefined {
  const message = fold(request.message);
  if (!asksForAction(message)) return;
  if (/\b(open|go to|take me|abre|abrir|lleva(?:me)?)\b/.test(message)) {
    if (/\b(degree|record|expediente|carrera)\b/.test(message)) return { kind: "navigate", path: "/degree" };
    if (/\b(e[- ]?permit|permiso)\b/.test(message)) return { kind: "navigate", path: "/epermit" };
    if (/pathway|transfer|traslad/.test(message)) return { kind: "navigate", path: "/pathways" };
    if (/commute|mobility|travel|acceso|movilidad/.test(message)) return { kind: "navigate", path: "/mobility" };
    if (/saved|semester|guardad|semestre/.test(message)) return { kind: "navigate", path: "/plan" };
    if (/source|privacy|fuente|privacidad/.test(message)) return { kind: "navigate", path: "/sources" };
    if (/\b(home|dashboard|inicio)\b/.test(message)) return { kind: "navigate", path: "/" };
  }
  const filters: FinderFilters = {};
  const clear = /\b(clear|remove|quita|borra|elimina)\b/.test(message);
  if (/\b(evening|night|tarde|noche|nocturn[ao]s?)\b/.test(message)) filters.evening = clear ? null : "1";
  if (/\b(step[- ]free|sin escalones|sin escaleras)\b/.test(message)) filters.stepFree = clear ? null : "1";
  if (/\b(online|en linea|virtual(?:es)?)\b/.test(message)) filters.format = clear ? null : "online";
  else if (/\b(hybrid|hibrid[oa]s?)\b/.test(message)) filters.format = clear ? null : "hybrid";
  else if (/\b(in[- ]person|presencial)\b/.test(message)) filters.format = clear ? null : "in-person";
  if (clear && /\b(format|modalidad)\b/.test(message)) filters.format = null;
  if (clear && /\b(college|campus|institucion)\b/.test(message)) filters.college = null;
  if (clear && /\b(term|periodo|semestre)\b/.test(message)) filters.term = null;
  if (clear && /\b(query|course|curso|busqueda)\b/.test(message)) filters.q = null;
  if (!clear) {
    const term = request.message.match(/\b(?:fall|spring|summer|winter|primavera|otoño|verano|invierno)\s+\d{4}\b/i)?.[0];
    if (term) filters.term = term;
    const codes = request.message.matchAll(/\b([A-Za-z&]{2,8})[- ]?\d{2,5}[A-Za-z]{0,2}\b/g);
    for (const match of codes) {
      if (/^(?:me|my|at|in|on|en|after|before|from|last|top|first|show|find|fall|spring|summer|winter|term|periodo|creditos?|credits?|las|los)$/i.test(match[1])) continue;
      const prefix = message.slice(0, match.index);
      if (match[1] === match[1].toUpperCase() || /\b(?:find|show|course|search for|busca|buscar|curso|muestra)\s+$/.test(prefix)) {
        filters.q = match[0];
        break;
      }
    }
  }
  const patch = readFilters(filters);
  if (patch) return { kind: "filters", filters: patch };
  if (/\b(finder|search|buscador|busca|find)\b/.test(message)) return { kind: "navigate", path: "/finder" };
}

export function topicText(request: ChatRequest) {
  const current = fold(request.message);
  if (current.length < 35 && /\b(that|those|it|why|second|first|eso|esas|por que|segund[oa])\b/.test(current)) {
    return current + " " + fold(request.previous?.at(-1) ?? "");
  }
  return current;
}

export const permitTopic = (topic: string) => /\b(e[- ]?permit|permit|permiso)\b/.test(topic);
export const planTopic = (topic: string) => /propos|propuest|semester plan|plan.*semest|plan.*period|(?:my|mis?) (?:semesters?|semestres?)|course sequence|secuencia/.test(topic);
export const rankTopic = (topic: string) =>
  /rank|compar|better|mejor|resultado|result|top choice|class option|primera|orden|\b(first|second)\b/.test(topic);

export function requestedComparison(request: ChatRequest, preferred?: { left: number; right: number; field: "format" | "meetings" | "seats" }) {
  const text = topicText(request);
  const field = /time|meeting|hora|tarde|evening/.test(text) ? "meetings" :
    /format|modalidad|online|hybrid|hibrid|en linea/.test(text) ? "format" :
    /seat|open|cupo|plaza/.test(text) ? "seats" : preferred?.field ?? "seats";
  const mentions: Array<{ index: number; position: number }> = [];
  for (const match of text.matchAll(/(?:#|\b(?:result(?:ado)?s?|option|opcion|section|seccion)\s*#?)\s*([1-8])\b(?:\s+(?:and|with|to|versus|vs\.?|y|con)\s+#?([1-8])\b)?/g)) {
    mentions.push({ index: match.index ?? 0, position: Number(match[1]) });
    if (match[2]) mentions.push({ index: (match.index ?? 0) + match[0].length, position: Number(match[2]) });
  }
  const rows = request.shareContext ? request.context?.finder?.results ?? [] : [];
  rows.forEach((row, index) => {
    for (const key of ["code", "college"] as const) {
      const value = fold(row[key]);
      const start = text.indexOf(value);
      if (value.length >= 3 && start >= 0 && rows.filter((item) => fold(item[key]) === value).length === 1) {
        mentions.push({ index: start, position: index + 1 });
      }
    }
  });
  const positions = [...new Set(mentions.sort((a, b) => a.index - b.index).map((item) => item.position))];
  const left = positions[0] ?? preferred?.left ?? 1;
  const right = positions[1] ?? (preferred && preferred.right !== left ? preferred.right : left === 1 ? 2 : 1);
  return compareSections(request, left, right, field);
}

export function builtinReply(request: ChatRequest, reason: FallbackReason, provider: Provider | null): ChatReply {
  const facts = makeEvidence(request);
  const topic = topicText(request);
  let ids: string[];
  let comparison = null;
  if (permitTopic(topic)) {
    ids = /cancel|withdraw|retir/.test(topic) ? ["permitCancel", "permitSeat"] :
      /eligib|gpa|hold|requisit|elegib|bloqueo/.test(topic) ? ["permitEligibility", "permitApply"] :
        ["permitFit", "permitApply", "permitSeat"];
    if (/approv|aprob|inscrit|guarant|garanti|registrad/.test(topic)) ids = ["permitSeat", "permitStatus"];
  } else if (planTopic(topic)) {
    ids = ["proposed", "planCheck", "planMissing", "recordMissing", "terms"];
  } else if (rankTopic(topic)) {
    comparison = requestedComparison(request);
    ids = comparison ? ["rankOrder", "rankLimits"] : ["section1", "finderMissing", "rankOrder"];
  } else if (/step[- ]free|accesib|escaler|escalon/.test(topic)) {
    ids = ["access", "classSearch"];
  } else if (/transfer|equivalen/.test(topic)) {
    ids = ["equivalency", "permitFit"];
  } else if (/flag|nonapplicable|marcad|no aplic/.test(topic)) {
    ids = ["flagged", "recordMissing", "recordReview"];
  } else if (/credit|record|degree|audit|gradu|remain|need|major|expediente|carrera|falt|pendient/.test(topic)) {
    ids = /major|carrera|especialidad/.test(topic) ? ["major", "needed", "recordMissing", "recordGuide"] :
      ["remaining", "terms", "needed", "recordMissing", "recordGuide"];
  } else if (/finder|find|section|class|format|evening|course|busca|clase|curso|seccion|linea/.test(topic)) {
    ids = ["classSearch"];
  } else {
    ids = ["general"];
  }
  const blocks = ids.filter((id) => Object.hasOwn(facts, id)).map((id) => facts[id]);
  if (comparison) blocks.unshift(comparison);
  return { mode: "builtin", reason, provider, language: request.language, blocks, action: suggestedAction(request) };
}
