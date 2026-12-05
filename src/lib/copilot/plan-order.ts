import { normalizeCode, validCredits } from "../degree/record";
import { isObject } from "./contracts";
import { runModel } from "./model";

interface Course {
  code: string;
  credits: number | null;
  prerequisites: string[] | null;
}
interface OrderRequest {
  courses: Course[];
  load: number | null;
  priority: "prerequisites" | "lighter" | "course";
  course?: string;
}

function courseCode(value: unknown) {
  return typeof value === "string" && value.length <= 28 ? normalizeCode(value) : null;
}

function readCourse(value: unknown): Course | null {
  if (!isObject(value) || Object.keys(value).some(key => !["code", "credits", "prerequisites"].includes(key))) return null;
  const code = courseCode(value.code);
  const { credits, prerequisites } = value;
  if (!code || (credits !== null && !validCredits(credits))) return null;
  if (prerequisites === null) return { code, credits, prerequisites: null };
  if (!Array.isArray(prerequisites) || prerequisites.length > 20) return null;
  const requirements = prerequisites.map(courseCode);
  if (requirements.some(r => r === null)) return null;
  return { code, credits, prerequisites: [...new Set(requirements.filter(r => r !== null))] };
}

export function readOrderRequest(raw: unknown): OrderRequest | null {
  if (!isObject(raw) || Object.keys(raw).some(k => !["courses", "load", "priority", "course"].includes(k))) return null;
  const { load, priority } = raw;
  if (load !== null && (!validCredits(load) || load === 0)) return null;
  if (priority !== "prerequisites" && priority !== "lighter" && priority !== "course") return null;
  if (!Array.isArray(raw.courses) || !raw.courses.length || raw.courses.length > 40) return null;
  const courses: Course[] = [];
  const codes = new Set<string>();
  for (const value of raw.courses) {
    const item = readCourse(value);
    if (!item || codes.has(item.code)) return null;
    codes.add(item.code);
    courses.push(item);
  }
  if (priority === "course") {
    const course = courseCode(raw.course);
    return course && codes.has(course) ? { courses, load, priority, course } : null;
  }
  return raw.course === undefined ? { courses, load, priority } : null;
}

/** Choose among reviewed, schedulable starting points that meet the student's stated priority. */
export function firstChoices(input: OrderRequest): string[] {
  const catalog = new Map(input.courses.map(c => [c.code, c]));
  const ready = input.courses.filter(c => c.credits !== null && (input.load === null || c.credits <= input.load) &&
    !c.prerequisites?.some(p => catalog.has(p)));
  if (!ready.length) return [];
  if (input.priority === "lighter") {
    const minCredits = Math.min(...ready.map(c => c.credits!));
    return ready.filter(c => c.credits === minCredits).map(c => c.code);
  }
  const prerequisitesOf = (code: string) => {
    const seen = new Set<string>();
    const pending = [code];
    while (pending.length) {
      const next = pending.pop()!;
      if (seen.has(next)) continue;
      seen.add(next);
      for (const pre of catalog.get(next)?.prerequisites ?? []) if (catalog.has(pre)) pending.push(pre);
    }
    return seen;
  };
  if (input.course) {
    const needed = prerequisitesOf(input.course);
    return ready.filter(c => needed.has(c.code)).map(c => c.code);
  }
  const ancestry = input.courses.map(c => prerequisitesOf(c.code));
  const scored = ready.map(c => ({ code: c.code, count: ancestry.filter(set => set.has(c.code)).length }));
  const best = Math.max(...scored.map(s => s.count));
  return scored.filter(s => s.count === best).map(s => s.code);
}

export function completeOrder(value: unknown, courses: Course[], starts: string[]): string[] | null {
  if (!isObject(value) || typeof value.first !== "string" || !starts.includes(value.first)) return null;
  const codes = courses.map(c => c.code);
  if (!Array.isArray(value.next) || value.next.length > 8 ||
      value.next.some(code => typeof code !== "string" || !codes.includes(code))) return null;
  return [...new Set([value.first, ...value.next as string[], ...codes])];
}

export async function suggestOrder(input: OrderRequest, signal: AbortSignal) {
  const starts = firstChoices(input);
  if (!starts.length) return { status: 422, body: { error: "Review the course credits, prerequisites and credit load before requesting a suggestion." } };
  const codes = input.courses.map(c => c.code);
  const result = await runModel({
    system: "You advise a CUNY student about a proposed course order. Use only the supplied reviewed courses. Choose a first course from the eligible starting choices, then up to eight distinct courses to prioritize for subsequent placement. For prerequisites, favor courses that unlock later requirements. For lighter, favor lower credit loads. For a named course, favor its prerequisites and then the named course. Other unlisted prerequisites are checked separately. Never invent a course, offering, completion or approval.",
    input: { priority: input.priority, focusCourse: input.course, creditLoad: input.load, eligibleStartingChoices: starts, reviewedCourses: input.courses },
    schema: { type: "object", additionalProperties: false, required: ["first", "next"], properties: {
      first: { type: "string", enum: starts },
      next: { type: "array", minItems: 0, maxItems: Math.min(8, Math.max(0, codes.length - 1)), items: { type: "string", enum: codes } },
    } }, maxTokens: 220,
  }, signal);
  if (!result.ok) return { status: 503, body: { error: "AI suggestions are unavailable. Your reviewed semester plan is still available." } };
  const order = completeOrder(result.value, input.courses, starts);
  if (!order) return { status: 502, body: { error: "The model did not return a usable course order. Try again or use your reviewed plan." } };
  return { status: 200, body: { mode: "model", provider: result.provider, basis: input.priority, order } };
}
