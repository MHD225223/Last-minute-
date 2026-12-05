import { destinations, isObject, type Action, type FinderFilters } from "./contracts";
import { singleLine } from "./input";

const keys = ["q", "college", "term", "evening", "stepFree", "format"] as const;

export function readFilters(value: unknown): FinderFilters | null {
  if (!isObject(value) || Object.keys(value).some((key) => !keys.some((allowed) => key === allowed))) return null;
  const filters: FinderFilters = {};
  for (const key of keys) {
    if (!Object.hasOwn(value, key)) continue;
    const item = value[key];
    if (item === null) {
      filters[key] = null;
    } else if (key === "format") {
      if (item !== "online" && item !== "hybrid" && item !== "in-person") return null;
      filters.format = item;
    } else if (key === "evening" || key === "stepFree") {
      if (item !== "1") return null;
      filters[key] = item;
    } else {
      const text = singleLine(item, key === "term" ? 40 : 80);
      if (!text || !/^[\p{L}\p{N}][\p{L}\p{M}\p{N} .,()&'’_-]*$/u.test(text)) return null;
      filters[key] = text;
    }
  }
  return Object.keys(filters).length ? filters : null;
}

export function readAction(value: unknown): Action | undefined {
  if (!isObject(value)) return;
  if (value.kind === "navigate") {
    const path = destinations.find((entry) => entry === value.path);
    if (path) return { kind: "navigate", path };
  }
  if (value.kind === "filters") {
    const filters = readFilters(value.filters);
    if (filters) return { kind: "filters", filters };
  }
}

export function actionHref(action: Action, current: URL): string {
  if (action.kind === "navigate") return action.path;
  const params = new URLSearchParams();
  if (current.pathname === "/finder") {
    for (const key of keys) {
      const item = current.searchParams.get(key);
      if (item !== null && readFilters({ [key]: item })) params.set(key, item);
    }
    // Keep the finder's own disambiguation and sort state for preference-only edits.
    const changesCourse = (["q", "college", "term"] as const).some((key) =>
      Object.hasOwn(action.filters, key) && action.filters[key] !== current.searchParams.get(key));
    const existing = current.searchParams;
    if (!changesCourse) {
      const subject = existing.get("subject");
      const course = existing.get("course");
      if (subject && /^[A-Z0-9& .-]{1,16}$/.test(subject)) params.set("subject", subject);
      if (course && /^\d{1,12}\/\d{1,4}$/.test(course)) params.set("course", course);
      if (existing.get("edit") === "1") params.set("edit", "1");
    }
    const priority = existing.get("priority");
    if (priority && ["commute", "walking", "transfers", "college"].includes(priority)) params.set("priority", priority);
  }
  for (const [key, item] of Object.entries(action.filters)) {
    if (item === null) params.delete(key);
    else params.set(key, item);
  }
  const query = params.toString();
  return query ? "/finder?" + query : "/finder";
}

export function returnHref(url: URL): string {
  return /^\/(?![\\/])/.test(url.pathname) ? url.pathname + url.search + url.hash : "/";
}

function directoryWords(value: string): string[] {
  return value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()
    .replace(/\bprimavera\b/g, "spring").replace(/\botono\b/g, "fall")
    .replace(/\bverano\b/g, "summer").replace(/\binvierno\b/g, "winter")
    .split(/[^a-z0-9]+/).filter(Boolean);
}

/** Only the published finder directory can turn a college or term name into an ID. */
export function resolveDirectory(filters: FinderFilters, directory: unknown): FinderFilters | null {
  if (!isObject(directory)) return null;
  const resolved = { ...filters };
  for (const [key, listKey] of [["college", "colleges"], ["term", "terms"]] as const) {
    const requested = filters[key];
    if (!requested) continue;
    const options = directory[listKey];
    if (!Array.isArray(options) || options.length > 300) return null;
    const words = directoryWords(requested);
    if (!words.length) return null;
    const entries = options.filter((entry: unknown): entry is { id: string; name: string } =>
      isObject(entry) && typeof entry.id === "string" && typeof entry.name === "string" &&
      (key === "term" ? /^\d{4}$/ : /^[A-Z0-9]{1,8}$/).test(entry.id));
    const exact = entries.filter((entry) => entry.id.toLowerCase() === requested.toLowerCase() ||
      entry.name.toLowerCase() === requested.toLowerCase());
    const matches = exact.length ? exact : entries.filter((entry) =>
      words.every((word) => directoryWords(entry.name).includes(word)));
    if (matches.length !== 1) return null;
    resolved[key] = matches[0].id;
  }
  return resolved;
}
