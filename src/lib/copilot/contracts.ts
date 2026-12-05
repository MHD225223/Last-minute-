export const languages = ["en", "es"] as const;
export type Language = (typeof languages)[number];

export const sources = {
  permit: {
    title: "CUNY ePermit",
    url: "https://www.cuny.edu/about/administration/offices/registrar/resources/epermit/",
  },
  permitStatus: {
    title: "York College Registrar · ePermit status",
    url: "https://www.york.cuny.edu/registrar/faq",
  },
  classes: {
    title: "CUNY Global Class Search",
    url: "https://globalsearch.cuny.edu/CFGlobalSearchTool/search.jsp",
  },
  transfer: {
    title: "CUNY Transfer Explorer",
    url: "https://explorer.cuny.edu/",
  },
  degree: {
    title: "CUNY DegreeWorks",
    url: "https://www.cuny.edu/about/administration/offices/cis/degreeworks/",
  },
} as const;
export type SourceId = keyof typeof sources;

export interface FinderContext {
  course: string;
  results: Array<{
    code: string;
    college: string;
    format: string;
    seats: string | number | null;
    meetings: string[];
    source: string | null;
  }>;
}

export interface RecordContext {
  major: string | null;
  remainingCredits: number | null;
  terms: number | string[] | null;
  neededCourses: string[];
  flaggedCredits: number | null;
  semesterPlan?: Array<{ label: string; courses: string[]; credits: number }>;
}

export interface AcademicContext {
  finder?: FinderContext;
  record?: RecordContext;
}

export interface ChatRequest {
  message: string;
  language: Language;
  previous?: string[];
  shareContext?: boolean;
  context?: AcademicContext;
}

export interface FinderFilters {
  q?: string | null;
  college?: string | null;
  term?: string | null;
  evening?: "1" | null;
  stepFree?: "1" | null;
  format?: "online" | "hybrid" | "in-person" | null;
}

export const destinations = ["/", "/degree", "/finder", "/plan", "/pathways", "/mobility", "/epermit", "/sources"] as const;
export type Destination = (typeof destinations)[number];
export type Action =
  | { kind: "filters"; filters: FinderFilters }
  | { kind: "navigate"; path: Destination };

export type Provider = "llama.cpp" | "Ollama" | "Gemini";
export type FallbackReason = "unconfigured" | "unavailable" | "unusable" | "busy" | "connection";
export interface AnswerBlock {
  kind: "evidence" | "estimate" | "advisor";
  text: string;
  sources: SourceId[];
  origin?: "finder" | "record" | "method";
  listings?: Array<{ position: number; url: string }>;
}
export interface ChatReply {
  mode: "model" | "builtin";
  language: Language;
  provider: Provider | null;
  reason?: FallbackReason;
  blocks: AnswerBlock[];
  action?: Action;
}

export const auditStatuses = [
  "needed", "completed", "transfer", "in-progress", "nonapplicable", "unresolved",
] as const;
export interface AuditItem {
  /** Zero-based index in the original submitted lines array. */
  line: number;
  code: string;
  status: (typeof auditStatuses)[number];
  credits: number | null;
}

export function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
