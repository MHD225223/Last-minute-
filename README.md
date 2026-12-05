# Degree Path Copilot

A CUNY student can plan the rest of a degree, find a course at a different college, and bring the evidence to an advisor. Course and section results come from public CUNY sources. The app runs without a student account.

## Run locally

Install Node.js 24 LTS or newer and run the following in the repository.

```sh
npm ci
npm run dev
```

Open [the student workspace](http://localhost:3000). The server needs HTTPS access to the official sources. The npm scripts use the operating system's certificate store.

### Enable AI

On Windows x64, the included launcher can install a local Qwen model and llama.cpp under the ignored `.local-ai/` directory. The first run downloads about 692 MB and verifies both files against pinned publisher hashes. Run the launcher without `-Download` on subsequent starts.

```powershell
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\scripts\start-local-ai.ps1 -Download
```

Add these lines to `.env.local` and restart Next.js.

```dotenv
LOCAL_AI_BASE_URL=http://127.0.0.1:3016/v1
LOCAL_AI_MODEL=qwen2.5-0.5b-instruct
```

The assistant also supports a local Ollama model or server-side Google Gemini credentials. Choose one configuration in [.env.example](.env.example). The chat drawer identifies the provider for each answer and offers source-linked built-in guidance if the model is unavailable.

## Student workflows

- **My degree path** opens a text-based DegreeWorks PDF in the browser. Students can also enter a record manually. They review course statuses, credits, prerequisites and their credit-load target. **Arrange courses with AI** proposes an order that can prioritize a prerequisite chain, a lighter course, or a specific requirement. Students preview the actual semesters before applying the order. The planner checks prerequisites and credit limits again, and marks conditional work for advisor review. Image-only audits support manual entry.
- **Course finder** starts with the home college, home course and term. It follows published incoming transfer rules, retains course combinations and conditions, and finds host sections. Compare up to three sections by meetings, format, seat observation, saved trip and outstanding questions. Work hours, existing classes and selected courses constrain the search.
- **Commute & access** accepts a campus or a student-confirmed NYC street address and a departure or arrival time. Students can compare trips, walking distances, transfers, and individual legs. Selecting a trip shares its summary with the finder for 30 minutes. Walking totals use reported leg distances, walking steps, or the mapped route when available. Partial distances stay labeled as subtotals. The campus directory includes 26 locations and seven building guides with college-published entrance or elevator details.
- **Transfer pathways** searches BMCC’s published CUNY program agreements and includes individually sourced LaGuardia and Queensborough routes. Each pathway links its source. Transfer What-If and CUNY program comparison cover additional planning questions.
- **Saved semester** refreshes selected sections, checks recorded meetings for conflicts and prints the proposed degree plan, selected sections, and their sources for advisor review. **ePermit guide** links each stage to official instructions.
- **Ask Copilot** answers questions in English and Spanish, explains reviewed academic information and finder results when the student shares context, and proposes filter adjustments that the student can apply or undo.

## Source coverage

Transfer Explorer supplies host-to-home rules. CUNY Global Search supplies observed section and seat information for the selected term. Caches refresh directory and equivalency information after 15 minutes and class listings after two minutes. Both services expose public website flows that can change. The interface identifies incomplete source checks and keeps unknown information visible. [CUNY Transfer Explorer](https://explorer.cuny.edu/course-transfer) · [CUNY Global Search](https://globalsearch.cuny.edu/CFGlobalSearchTool/search.jsp)

A seat observation can change before registration. The home college determines degree applicability and ePermit eligibility. After approval the student must register with the host college. [CUNY University Registrar](https://www.cuny.edu/about/administration/offices/registrar/resources/epermit/)

NYC GeoSearch resolves addresses that students choose to submit. Transitous estimates trips from public transport data. Light local development requests are enabled by default. A production deployment must meet the provider’s usage conditions and explicitly set `MOBILITY_TRANSITOUS_ENABLED=true` to use the public service. Official campus and MTA links remain available when a provider is unavailable. [NYC GeoSearch](https://geosearch.planninglabs.nyc/) · [Transitous usage conditions](https://transitous.org/api/) · [MTA accessibility](https://www.mta.info/accessibility)

## Student data

The PDF stays in the browser. Only reviewed academic fields and source notes enter this tab’s academic record. A student can clear the record from My degree path. Optional AI audit organization sends the excerpts the student selects. AI ordering shares the displayed course codes, credits, prerequisites, load and priority. Chat offers a separate control for sharing academic or search context. Saved public section identifiers and recurring busy times persist in local browser storage. Trip lookups require permission, and the app stores only the selected route summary. Keep personal records, model weights and provider secrets out of Git.

## Verify the build

```sh
npm test
npm run lint
npm run build
npm start
```

To run the audit-review browser regression, leave the local site running. Install Chromium with `npx playwright install chromium`, then run `npm run test:browser` in a second terminal. Set `PATHPILOT_TEST_ORIGIN` to use another local port or `PATHPILOT_TEST_CHROME` to use an installed Chromium-based browser. The test constructs a synthetic PDF in memory.

With the local Qwen service running, PowerShell can also exercise the real model during the automated tests.

```powershell
$env:PATHPILOT_COPILOT_PROBE = '1'
node --env-file=.env.local node_modules/vitest/vitest.mjs run
```

The main modules live under `src/lib/degree`, `finder`, `cuny`, `mobility`, `pathways` and `copilot`. Source credits, including the home page’s photograph, are available in the app under **Sources & privacy**. [Contributor handoff](HANDOFF.md)
