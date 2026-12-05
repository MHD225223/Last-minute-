# PathPilot

A responsive course explorer for the IA Innovation Challenge. Search a home-college course, browse directional equivalencies for a semester, and inspect offered sections and evidence.

All records are fictional and labeled **Demo data**. No account, audit upload, or API key is required.

## Run locally

Use Node 22 or newer.

```sh
npm ci
npm run dev
```

Open http://localhost:3000. Choose **Explore courses**, then try `MATH 101` or `algebra` at Demo Home College for Spring 2027.

```sh
npm test
npm run lint
npm run build
```

## What works

- Home-college code/title search and semester selection, with URL-based filters.
- Explicit directional mappings checked against the selected term's start date.
- Separate groups for offered sections, unknown meeting/seat information, and mappings without known sections.
- Required linked labs shown with their parent section, never as standalone search choices.
- Section details with credits, format, recorded meetings, seat observations, mapping conditions, and evidence.
- Mobile layout, keyboard focus, a skip link, loading feedback, empty results, and missing-section handling.
- Recurring blocked-time input, date-aware conflicts including linked labs, required format filters, optional time preferences, and deterministic ranking.
- Comparison of up to three course alternatives, with commute and access kept explicitly unknown.
- A reviewed sample academic record, next-semester suggestions, conditional prerequisites, credit targets, and whole-plan conflict checks.
- Browser-local saving/loading/deletion of fictional plans and print-friendly export.

## Next slice

Open **My semester** (`/plan`) to try the full sample journey. Confirm the fictional record, select CS 101 and MATH 201, then save or print the proposed semester. To demonstrate a conflict, mark MATH 101 as not passed, review again, and select its evening MAT 110 section together with CS 101.

The sample uses four simple requirement groups, no overlap credit, and passing/accepted completion statuses. It does not implement real program rules, grade thresholds, future-term planning, or new concurrent corequisite combinations. Travel buffers cannot be checked without route data. Search preferences are local to each course explorer and are not carried into the semester planner.

AI chat, PDF extraction, real course/route/access data, accounts, cloud persistence, and ePermit submission are still future work. The demo needs no API keys. The ePermit checklist links current official guidance; it does not establish approval or registration.

Verification: 21 unit tests, lint, and production build; browser checks cover ranking, required lab conflicts, format exclusion, comparison, reviewed planning, save/reload, whole-plan conflicts, 390px layout, and print styling.

The versioned fixture is `data/fixtures/demo/catalog.json`; the replaceable data-access contract is `src/lib/data/provider.ts`. The fixture includes overlapping Host A/Host B meetings, an unmapped course with the same title, a mapping without a section, unknown meeting/seat data, and an evening class with a required lab.

See [the build plan](docs/PathPilot-Build-Plan.md) and [the collaboration handoff](HANDOFF.md).
