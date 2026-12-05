export interface SavedSection {
  collegeId: string;
  termId: string;
  subjectId: string;
  classNumber: string;
}
export const PLAN_KEY = "pathpilot-cuny-sections-v1";
export function readSavedSections(raw: string | null): SavedSection[] {
  if (!raw) return [];
  const value: unknown = JSON.parse(raw);
  if (!Array.isArray(value) || value.length > 12)
    throw new Error("Saved class list is invalid.");
  const ids = new Set<string>();
  return value.map((item) => {
    if (
      !item ||
      typeof item !== "object" ||
      typeof item.collegeId !== "string" ||
      typeof item.termId !== "string" ||
      typeof item.subjectId !== "string" ||
      typeof item.classNumber !== "string" ||
      !/^[A-Z0-9]{1,8}$/.test(item.collegeId) ||
      !/^\d{4}$/.test(item.termId) ||
      !/^[A-Z0-9& -]{1,16}$/.test(item.subjectId) ||
      !/^\d{1,8}$/.test(item.classNumber)
    )
      throw new Error("Saved class list is invalid.");
    const key = `${item.collegeId}-${item.termId}-${item.classNumber}`;
    if (ids.has(key)) throw new Error("Saved class list contains duplicates.");
    ids.add(key);
    return {
      collegeId: item.collegeId,
      termId: item.termId,
      subjectId: item.subjectId,
      classNumber: item.classNumber,
    };
  });
}
