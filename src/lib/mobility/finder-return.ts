import type { Preferences } from "../finder/location";
import type { FinderInput } from "../finder/types";

const finderFields = new Set<string>([
  "college", "term", "q", "subject", "course", "format", "evening", "stepFree", "priority", "edit",
] satisfies (keyof FinderInput | keyof Preferences | "edit")[]);

export function finderReturnHref(back: string | string[] | undefined): string | null {
  if (back === "/finder" || back === "/finder?") return "/finder";
  if (typeof back !== "string" || back.length > 2048 || !back.startsWith("/finder?") ||
      back.includes("#") || /\p{Cc}/u.test(back)) return null;

  // Next has decoded the outer parameter. Parse the inner query exactly once
  // and reconstruct it on a fixed path; Finder reads the first value per field.
  const clean = new URLSearchParams();
  for (const [field, value] of new URLSearchParams(back.slice("/finder?".length))) {
    if (!finderFields.has(field) || clean.has(field)) continue;
    if (/\p{Cc}/u.test(value)) return null;
    clean.set(field, value);
  }
  return clean.size ? "/finder?" + clean.toString() : null;
}
