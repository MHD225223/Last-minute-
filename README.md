# PathPilot

PathPilot searches **real CUNY class listings and incoming transfer rules**. The default application no longer uses fictional colleges, courses, mappings, or sections. Historical fixtures remain only for automated regression tests.

## Run

Use Node 24 LTS or newer. The scripts enable Node's normal system certificate trust store; certificate verification is never disabled.

```sh
npm ci
npm run dev
```

Open http://localhost:3000.

- **Course search:** choose a college and semester, load its subjects, then retrieve undergraduate sections. Filter course titles/codes, instruction mode, seat observations, and unavailable weekly times. Compare up to three sections and add public class identifiers to your semester.
- **Find equivalents:** choose the home college, subject, and course. Incoming host-to-home rules come from CUNY Transfer Explorer. Multi-course combinations stay intact. Choose a semester and follow a host option to actual section results.
- **My semester:** selected public class identifiers are saved on this browser. On load, they are re-resolved against the source before displaying meetings or checking overlaps. Print the proposed schedule or remove saved selections.

## Verification

```sh
npm test
npm run lint
npm run build
npm start
```

31 tests cover existing academic-rule regression cases plus source-page parsing, real-form request semantics, malformed stored identifiers, transfer direction, and multi-course awards. Browser checks exercised a real incoming mapping to host sections, adding an actual class, reloading a saved semester, an empty filter, and mobile layouts. A live source check returned 61 City College computer science sections for Spring 2027; counts and seat status change over time.

## Source integration

The adapter follows the official sites' published website flows. These are **website integrations, not promised public APIs**; markup or backend changes can interrupt them. Errors stay errors and never trigger a fictional-data fallback.

- [CUNY Global Search](https://globalsearch.cuny.edu/CFGlobalSearchTool/search.jsp): current institutions, terms, subjects, section identifiers, meetings/dates, rooms, instructors, instruction modes, and seat observations. Directory/subject choices are cached for 15 minutes; section results for two minutes. Reads have timeouts, bounded response sizes, fixed origins, and validated identifiers. Anonymous source-session cookies remain server-side.
- [CUNY Transfer Explorer](https://explorer.cuny.edu/course-transfer): current catalog choices and receiving-course evidence. The published `receiving-course` page establishes the host-to-home direction. Search choices and evidence are cached for 15 minutes. Source links and checked times are retained. Effective dates are not published on this view and therefore remain unverified.
- [CUNY Global Search FAQ](https://www.cuny.edu/academics/academic-programs/register-for-a-course/global-search-faq/) and [ePermit guidance](https://www.cuny.edu/about/administration/offices/registrar/resources/epermit/) provide official context. An ePermit is not registration or a seat guarantee.

Internal read endpoints are `GET /api/cuny/directory`, `/api/cuny/subjects?college=CTY01&term=1272`, and `/api/cuny/sections?college=CTY01&term=1272&subject=CMSC`. Source-provided choices determine valid identifiers; the examples are observations, not hardcoded production defaults.

## Remaining production work

This repository is now a real-data application, but it is not yet a complete production deployment:

- A confirmed home program and catalog year are needed to implement and verify real degree rules. Source prerequisite text is displayed, but is not silently interpreted as a complete academic eligibility engine.
- Source credits are shown in transfer evidence where present. Section credit totals, linked enrollment obligations, effective-period applicability, student-specific eligibility, and degree applicability still require verified data and rules.
- Private accounts, student-owned cloud plans, and personal audit processing require the Supabase project/connection and tested ownership policies. Only public class identifiers are currently stored locally; personal audits are not accepted.
- AI assistance requires a chosen model provider and server-side credentials. No scripted response is represented as AI.
- Route estimates, travel buffers, and building/transit accessibility need real providers and are kept unknown.
- Public deployment, source refresh monitoring, and multi-user load/rate controls must be completed before a public launch. Current in-process caches bound and deduplicate requests within one server process.

See [the build plan](docs/PathPilot-Build-Plan.md) and [current handoff](HANDOFF.md).
