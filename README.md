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

## Next slice

Availability, date-aware schedule checks, ranking, comparison, and whole-plan validation remain to be implemented. There is no live course data, route provider, academic audit processing, AI chat, persistence, or ePermit integration yet.

The versioned fixture is `data/fixtures/demo/catalog.json`; the replaceable data-access contract is `src/lib/data/provider.ts`. The fixture includes overlapping Host A/Host B meetings, an unmapped course with the same title, a mapping without a section, unknown meeting/seat data, and an evening class with a required lab.

See [the build plan](docs/PathPilot-Build-Plan.md) and [the collaboration handoff](HANDOFF.md).
