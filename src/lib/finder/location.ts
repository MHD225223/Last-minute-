import type { FinderInput } from "./types";

export const formats = ["online", "hybrid", "in-person"] as const;
export const priorities = ["commute", "walking", "transfers", "college"] as const;
export type Format = (typeof formats)[number];
export type Priority = (typeof priorities)[number];
export interface Preferences {
  evening: boolean;
  stepFree: boolean;
  format: Format | "";
  priority: Priority;
}

export function readInput(params: URLSearchParams): FinderInput {
  return {
    college: params.get("college") ?? "",
    term: params.get("term") ?? "",
    q: params.get("q") ?? "",
    subject: params.get("subject") ?? "",
    course: params.get("course") ?? "",
  };
}

export function readPreferences(params: URLSearchParams): Preferences {
  return {
    evening: params.get("evening") === "1",
    stepFree: params.get("stepFree") === "1",
    format: formats.find((item) => item === params.get("format")) ?? "",
    priority: priorities.find((item) => item === params.get("priority")) ?? "commute",
  };
}

export function replaceFields(params: URLSearchParams, changes: Record<string, string>) {
  const next = new URLSearchParams(params);
  for (const [key, value] of Object.entries(changes)) {
    if (value) next.set(key, value);
    else next.delete(key);
  }
  return next;
}

export function mobilityHref(college: string, finderQuery: string) {
  const back = finderQuery ? `/finder?${finderQuery}` : "/finder";
  return `/mobility?${new URLSearchParams({ college, back })}`;
}

export function validInput(input: FinderInput) {
  return /^[A-Z0-9]{1,8}$/.test(input.college) && /^\d{4}$/.test(input.term)
    && input.q.trim().length > 0 && input.q.length <= 96 && !/[\p{Cc}]/u.test(input.q)
    && (!input.subject || /^[A-Z0-9& .-]{1,16}$/.test(input.subject))
    && (!input.course || /^\d{1,12}\/\d{1,4}$/.test(input.course));
}
