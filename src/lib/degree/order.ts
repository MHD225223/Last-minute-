import { planDegree, type DegreeTerm } from "./plan";
import { normalizeCode, type DegreeCourse, type ReviewedRecord } from "./record";
import { boundedJson } from "./requests";

export const MAX_ORDER_COURSES = 40;
export const orderPriorities = {
  prerequisites: "Unlock prerequisites",
  lighter: "Lighter courses first",
  course: "Prioritize a course",
} as const;
export type OrderPriority = keyof typeof orderPriorities;

export function schedulableCourses(terms: DegreeTerm[]) {
  return terms.flatMap((term) => term.courses.map(({ course }) => course));
}

/** Reorder only the submitted needed entries. All fields still come from the reviewed record. */
function reorderRecord(record: ReviewedRecord, selected: DegreeCourse[], returned: unknown[]) {
  const byCode = new Map(selected.map((course) => [course.code, course]));
  const order = new Set<string>();
  for (const value of returned) {
    const code = typeof value === "string" && value.length <= 28 ? normalizeCode(value) : null;
    if (code && byCode.has(code)) order.add(code);
  }
  if (!order.size) throw new Error("The model did not return any of the submitted courses.");
  for (const course of selected) order.add(course.code);
  const reordered = Array.from(order, (code) => byCode.get(code)!);
  let next = 0;
  const courses = record.courses.map((row) => row.status === "needed" && byCode.has(row.code) ? reordered[next++] : row);
  return { ...record, courses };
}

export async function requestDegreeOrder(record: ReviewedRecord, priority: OrderPriority, focus: string, signal: AbortSignal) {
  const selected = schedulableCourses(planDegree(record).terms).slice(0, MAX_ORDER_COURSES);
  if (!selected.length || (priority === "course" && !selected.some((c) => c.code === focus)))
    throw new Error("Choose a schedulable course.");
  const data = await boundedJson(await fetch("/api/assistant/plan", {
    method: "POST", cache: "no-store", credentials: "same-origin", signal,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      courses: selected.map(({ code, credits, prerequisites }) => ({ code, credits, prerequisites })),
      load: record.profile.load, priority, ...(priority === "course" ? { course: focus } : {}),
    }),
  }), 12_000);
  if (!data || typeof data !== "object" || !("mode" in data) || data.mode !== "model" ||
    !("basis" in data) || data.basis !== priority || !("provider" in data) || typeof data.provider !== "string" ||
    !/^[a-z0-9][a-z0-9 ._-]{0,59}$/i.test(data.provider) || !("order" in data) ||
    !Array.isArray(data.order) || data.order.length > MAX_ORDER_COURSES)
    throw new Error("The service did not return a usable model order.");
  const proposed = reorderRecord(record, selected, data.order);
  return { record: proposed, plan: planDegree(proposed), provider: data.provider };
}

export type DegreeOrderPreview = Awaited<ReturnType<typeof requestDegreeOrder>>;
