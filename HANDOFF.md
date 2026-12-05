# Handoff: PathPilot (Claude → Codex)

## Current direction: real application, not a demo

The owner explicitly rejected stopping at a fictional prototype. Continue from **`codex/real-cuny-data`**. Older demo/scaffold notes below are historical and do not describe the default application anymore.

- `/search` reads real CUNY Global Search choices and section results. `/equivalencies` reads real Transfer Explorer incoming rules and links host options to current-term Global Search sections. `/plan` saves public class identifiers locally and re-resolves them from the source before schedule checks.
- Fixture-backed UI components have been removed. Fictional fixtures remain for regression tests only. No fallback from an unavailable source to fictional results exists.
- Live verified case: CTY01 / 1272 / CMSC returned 61 sections; City College CSC 10000 (`045511/1`) returned three distinct incoming award groups and six host options, including combined-credit awards. Those counts are observations and must not be hardcoded.
- Node runs with normal system CA trust (`--use-system-ca`). In this workstation's restricted environment Transfer Explorer additionally required network access outside the sandbox; certificate validation was never disabled.
- Source adapters are in `src/lib/cuny/`. These follow published public website forms/AJAX requests, not a documented stable public API. Subject identifiers can differ: e.g. Transfer Explorer's `CSC` is Global Search's `CMSC`; the source metadata supplies that relationship.
- Transfer effective dates, personal degree applicability, academic eligibility, linked enrollment requirements, and route/access facts remain unverified. Keep those limits visible. Never collapse multi-course source awards into single-course equivalencies.
- 31 tests plus real browser checks passed for incoming mapping → host sections → add actual class → refresh saved semester, empty results, and mobile layout. The source image alt-text bug (closed seats labeled alt="Open") is covered; status title/filename take precedence.
- Needed from the owner: first supported home college/program/catalog year; the Supabase project connection for private accounts; selected AI provider and server-side credentials. A Supabase integration was suggested but is not confirmed connected. Do not claim accounts, uploads, AI, or cloud persistence are already active.

Use the current README for run commands and integration limitations. Next work should complete real student/program workflows once their data and service connections are known.

Branch: `claude/work` · Date: 2026-12-04

## Challenge in one paragraph

Build **PathPilot**, a responsive website that helps CUNY students pick next-semester courses and find equivalent classes at other CUNY colleges that fit their degree requirements, schedule, commute, and accessibility needs. It includes a DegreeWorks PDF reader, an AI assistant that explains results grounded in app records, and saved plans with ePermit guidance. Full requirements are in [`docs/PathPilot-Build-Plan.md`](docs/PathPilot-Build-Plan.md). Treat that file as the spec.

## Rules that must not be broken

- **Code decides, the model explains.** Equivalency lookups, prerequisite checks, credits, conflicts and ranking all run in TypeScript. The AI never invents courses, mappings, seats or approvals.
- **Equivalencies are directional and explicit.** A similar title isn't a mapping, and A→B doesn't imply B→A. A mapping isn't an offered section.
- **Unknown stays unknown.** Missing meeting, seat, travel or access data goes into a "Needs confirmation" group. It never becomes zero or a confirmed match.
- **Hard constraints come before preferences.** A conflict, missing prerequisite or missing equivalency can't be outscored. Ties are broken the same way every time.
- **Label demo data.** All prototype data is fictional and shows "Demo data" wherever it appears.
- **No secrets or real student data in git.** Use `.env.local` (already ignored by `.gitignore`) and commit only `.env.example`.

## Current progress

- [x] Requirements captured in `docs/PathPilot-Build-Plan.md`
- [x] `.gitignore` covering env files, keys, Supabase temp files, uploads and build output
- [x] Task 1 (scaffold): Next.js 16 + TypeScript + ESLint + Vitest, folder layout from plan §6, `.env.example`
- [x] Task 2 (started): core record types in `src/lib/data/types.ts`, demo fixture in `data/fixtures/demo/catalog.json` (3 colleges, 1 directional mapping, 1 section)
- [x] Task 3 (started): directional equivalency search in `src/lib/equivalency/search.ts` with 6 passing tests covering acceptance checks 1-3, effective dates, term filtering and stable ordering
- [ ] Still to do in tasks 2-3: fixtures with deliberate conflicts, a mapping with no section, a section with missing meetings and a linked lab. Also the data-access interface and the Course Search and Course Details screens. The home page is a placeholder.

## How to run

```bash
npm install
cp .env.example .env.local   # optional for now; never commit real values
npm run dev                  # http://localhost:3000
npm test                     # Vitest
npm run lint
npx tsc --noEmit             # run `npx next typegen` first on a fresh clone
```

Node 22+ is required (Vitest 5 and `@types/node` 22). The prototype needs no API keys until the AI phase (4).

## Suggested tasks for Codex, in order

1. **Scaffold.** `create-next-app` with TypeScript, App Router, ESLint and Vitest. Add `.env.example` with placeholder names only. Lay out folders following plan §6: `src/app` (screens and route handlers), `src/lib/rules`, `src/lib/equivalency`, `src/lib/schedule`, `src/lib/ranking`, `src/lib/ai`, `src/lib/data` (data-access interface), `data/fixtures/demo/`.
2. **Types and fixtures.** Define TypeScript types for the plan §4 records (Course, Equivalency, Section/Meeting, Plan, Evidence and so on). Create versioned demo JSON: 3–4 fictional colleges, directional mappings, and term sections that include deliberate conflicts, a mapping with no section, a section with missing meetings, and a linked lab.
3. **Phase 1, course search.** Data-access interface over the fixtures, equivalency search (direction and effective dates), section lookup per term, plus the Start, Course Search and Course Details screens. Write tests for acceptance checks 1–3 first.
4. **Phase 2, schedule and ranking.** Blocked-time input, a date-aware conflict checker (America/New_York, linked components), format filters, deterministic preference ranking, a "Needs confirmation" group, and a comparison table. Tests for checks 6, 8 and 9.
5. **Phase 3, planner.** A fictional sample audit plus manual entry, a review screen, prerequisite and corequisite checks with conditional handling for in-progress courses, next-semester suggestions, and whole-plan revalidation. Tests for checks 4, 5 and 7.
6. Then Phases 4–6 as written in the plan (AI assistant, print export and ePermit checklist, accessibility pass, then a Supabase pilot with RLS for check 12).

## Open questions for the project owner

- What's the deadline and how is it judged or submitted? This decides how far past Phase 3 to go.
- Which AI provider, and who supplies the API key?
- Is deployment required (for example Vercel), or is a local demo enough?

## Working agreement

### Codex playable-demo update

Branch: `codex/schedule-ranking`, built on `codex/course-search`.

- Added Phase 2 controls for recurring blocked time, date-aware conflict checks (including required labs), required delivery format, optional time-of-day ranking, and comparison of up to three alternatives. Required failures are excluded before ranking; uncertain options stay separate.
- Added `/plan` with a reviewed fictional academic record, manual status corrections, a credit target, next-semester suggestions, and conditional prerequisites. Demo program rules are intentionally small and explicitly described in the UI.
- Every selection rechecks recorded meetings across the whole plan and within linked components. Unavailable meetings and seats remain questions. Route/access records and travel buffers are not available.
- Added browser-local save/load/delete for fictional plans and print export, plus links to official CUNY ePermit guidance. No uploads, personal data, accounts, or server persistence were enabled.
- 21 unit tests cover search, ranking, calendar overlap, academic rules, credit limits, and plan checks. Browser tests exercised ranking, lab conflicts, comparison, format exclusions, record review, conditional recommendations, persistence, whole-plan conflicts, mobile width, and print. A deliberately inverted overlap rule was caught by regression tests.
- Next: choose an AI provider, add a server-only grounded assistant with explicit unavailable-service behavior, then bundled PDF extraction/review. Real-data coverage and a private-account pilot remain later phases. Do not imply those integrations already exist.
- Search filter state is currently local to each course explorer; it is not shared with the semester planner. Academic grades are represented only as passing/accepted completion, in-progress, or not passed, not a real transcript grade evaluator.

Official ePermit source checked during implementation: https://www.cuny.edu/about/administration/offices/registrar/resources/epermit/ . An ePermit does not itself register a student or guarantee enrollment.

### Codex course-search handoff

Branch: `codex/course-search`, based on `claude/work` commit `39431cd`.

- Completed the fixture-backed provider contract, home-course code/title search, and term lookup.
- Added Start, Course Search, and Course Details screens with fictional-data labels and responsive layouts.
- Expanded fixtures with unknown meetings/seats, a required linked lab, a mapping without an offering, and overlapping Host A/Host B meetings for schedule tests.
- Linked components are excluded from standalone equivalency results and displayed with their parent section.
- Verified nine unit tests, ESLint, and a production build. Browser checks passed at 1440px and 390px for search, linked-lab details, no results, unavailable semester, missing section, and horizontal overflow; no browser exceptions.
- Next owner can start Phase 2: availability input, date-aware conflicts across required components, format filtering, ranking, and comparison. Provider interface lives in `src/lib/data/provider.ts`; keep fixture changes compatible with existing search tests.
- Course equivalency dates currently use the selected term start date. Full-session applicability, academic eligibility, travel, and access validation remain future work; current screens explicitly state these limits.

The earlier Current progress and Suggested tasks sections describe Claude's starting point; tasks 2–3 now have the course-search slice above implemented.

Claude works on `claude/work`. Keep PRs small and per phase, and update the Current progress section of this file when you finish a task.
