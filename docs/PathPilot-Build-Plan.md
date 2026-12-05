# PathPilot — Software Build Plan

> Source: challenge brief provided by the project owner (2026-12-04). Copied here verbatim, with tables converted to Markdown.

**Purpose:** Build a website that helps CUNY students choose their next courses and find equivalent classes that fit their academic requirements, schedule, commute, and accessibility needs.

**Platform:** A responsive website that works on phones, tablets, and computers. A native mobile app can come later.

**Status:** This document defines the software to build. Its proposed features have not been implemented as part of this plan.

## 1. Main student experience

The student enters their college, academic information, available hours, and preferences. PathPilot proposes courses for the next semester. The student can select a course to search for equivalent options at other CUNY colleges, compare sections, ask the AI assistant questions, and save a proposed schedule.

Students should also be able to search for one course without completing an entire academic profile. A reviewed audit is needed for personalized degree planning, but basic course search should remain easy to access.

## 2. Functional requirements

### A. Student profile and availability

Collect the home college, program, catalog year, target semester, and desired credit load. Let the student enter completed and in-progress courses manually or review information extracted from an audit.

The student can block out work hours, existing classes, and other unavailable periods. Preferences include delivery format, preferred class times, maximum travel time, fewer transfers, and access needs. Let the student mark a preference as required or optional.

A nearby station or neighborhood can be used for travel searches; a full home address should be optional. Account creation becomes useful when the student wants to save plans across devices. The first prototype can use a sample profile without sign-in.

### B. DegreeWorks reader

Provide a PDF intake and review screen. Extract text from supported PDFs, use AI to organize it, and show the extracted information beside relevant source text or page references. The student must be able to correct each field before it affects a plan.

Separate completed requirements, accepted transfer credits, in-progress courses, and unfinished requirements. Keep ambiguous or unreadable fields unresolved. Do not calculate degree completion from total credits alone.

Start with a bundled fictional audit and manual entry. Support personal audit uploads in a later pilot once private storage, deletion, and clear processing information are implemented. A PDF without usable text should trigger a clear message and manual-entry option; scanned-document recognition can be added later.

### C. Next-semester course suggestions

Suggest courses that advance unfinished requirements and fit the student's target credit load. Show which requirement each proposed course addresses and why it was selected.

The planner must check the represented prerequisites, corequisites, minimum grades, and course availability. It should avoid repeating completed requirements or counting the same credits twice unless the program rules allow an overlap. In-progress prerequisites produce conditional recommendations until the necessary passing grade is confirmed.

Prioritize courses that unlock later requirements when supported by the program data. Show all assumptions. Allow the student to add or remove a course, then recalculate credits, conflicts, and remaining requirements.

Focus the first version on the next semester. A longer-term graduation plan belongs in a later release because future offerings and additional program rules may be unknown.

### D. Equivalent course finder

Allow searches by home-college course code or title. For the selected term, show matching courses at other colleges within the app's documented coverage.

Use an explicit equivalency record showing how a host course returns to the student's home college. A similar title or description is insufficient. Store direction, effective dates, conditions, source, and credit values. Do not assume a mapping works in reverse.

An equivalent course and an offered section are different things. First identify the equivalency, then look for sections in the chosen term. If a mapping exists but no section is known, display that situation clearly.

Each result should include the college, host course, recognized home course, credits, term, section, delivery format, required meeting times, and available source information.

### E. Schedule and format filters

Support in-person, hybrid, scheduled online, and asynchronous online formats. Check all required meetings, including linked labs and any documented required campus visits.

Use meeting dates as well as weekdays and times, so different sessions are handled correctly. For the initial version, use America/New_York for all displayed schedules.

Remove known conflicts from the main matching results. Show sections with incomplete meeting details in a separate group needing confirmation. Recheck the entire proposed schedule whenever the student adds a section; individually suitable courses may conflict with each other.

### F. Commute and accessibility comparison

Compare travel from the student's chosen starting point and between consecutive commitments. Display the departure time, estimated journey time, walking, transfers, provider, and checked time when available.

Keep campus and building access separate from transit access. An accessible station does not establish that the classroom or the entire journey is accessible. Unknown information stays unknown.

If confirmed step-free access is a requirement, incomplete options should appear under “Needs confirmation.” They should not receive a confirmed match badge. Include a configurable arrival buffer when checking travel between commitments.

The prototype can use explicitly fictional travel and accessibility records. Real estimates require a suitable route provider; select one after confirming coverage, permitted use, cost, and the access information it can actually supply.

### G. Ranking and comparison

Apply required conditions before ranking optional preferences. A high preference score cannot override a time conflict, a known missing prerequisite, or the absence of a valid equivalency.

For candidates that pass the represented checks, calculate preference scores in code. Let the student choose which factors matter most, then explain the strongest reasons and trade-offs. Scores describe personal fit, not the probability of approval.

Show uncertain candidates separately. A missing value must not become zero travel time or an assumed positive result. Use consistent tie-breaking so identical inputs return the same order.

Allow two or three options to be compared in a table showing college, class times, format, credits, commute, access, seat status, and unresolved questions.

### H. AI assistant

The assistant should answer questions using the student's reviewed academic data, current plan, displayed results, and approved reference material.

Examples include “Why was this course suggested?”, “Which option fits after work?”, “What is missing from this plan?”, and “Show online options.” When a request changes filters, show the updated filter values and provide an undo action.

The model can extract information, interpret a request, and explain results. Code should perform equivalency lookups, prerequisite checks, credit calculations, conflict checks, and ranking. Responses must refer to records the application actually retrieved.

If the app cannot establish an answer, the assistant should state the missing information and suggest the relevant next step. It must not invent a course, official mapping, seat, or approval. Start with English and add other languages after checking the quality of explanations and terminology.

### I. Saved plans and ePermit guidance

Let the student save selected courses, compare alternative schedules, and download a printable summary. Include course identifiers, term, meetings, requirement links, sources, assumptions, and questions for an advisor.

Provide links and a checklist based on current official ePermit guidance. CUNY states that an ePermit does not itself register the student or guarantee a seat. [3] Any personal progress labels such as “Request submitted” should be marked as student-reported unless an authorized integration confirms them.

## 3. Application screens

| Screen | Main content | Main action |
|---|---|---|
| Start | Short explanation, course search, sample profile, and sign-in when supported. | Search a course or start a plan. |
| My Profile | College, program, catalog year, target term, availability, and preferences. | Save planning inputs. |
| Review My Audit | Extracted requirements and courses, source passages, editable fields, and unresolved items. | Confirm the information. |
| My Semester | Proposed courses, requirement explanations, credit total, timetable, and conflicts. | Adjust the plan or find alternatives. |
| Course Search | Filters, ranked results, data coverage, and a group for uncertain results. | Select or compare sections. |
| Course Details | Equivalency evidence, section meetings, travel, accessibility, and source dates. | Add the section to the plan. |
| Compare and Save | Side-by-side options, selected schedule, ePermit guidance, and printable summary. | Save or download the plan. |

Keep the chat panel available from the audit, semester, and search screens. Include useful loading, no-results, stale-data, and error states. Use readable text, clear form labels, keyboard navigation, visible focus, and status messages that do not depend on color alone.

## 4. Data the software needs

| Record | Important fields |
|---|---|
| College and campus | Identifier, name, campus location, and official links. |
| Program and requirements | Program, catalog year, requirement groups, credit rules, allowed courses, and rule source. |
| Student academic record | Owner, reviewed courses, grades or status, accepted credits, requirement progress, and audit reference. |
| Course | College, course code, title, credits, prerequisites, corequisites, and effective dates. |
| Equivalency | Host course, recognized home course or requirement, conditions, effective dates, source, and verification time. |
| Section and meetings | Course, term, section identifier, delivery mode, date range, every required meeting, linked components, seat status, and checked time. |
| Availability and preferences | Owner, blocked periods, required conditions, preferred formats, travel limits, and optional priorities. |
| Route and access information | Locations, departure time, travel details, specific access facts, provider, and observation time. |
| Plan and plan items | Owner, target semester, selected requirements and sections, assumptions, validation results, and last update. |
| Evidence | Source URL or audit reference, the exact fact it supports, checked time, data origin, and any review state. |

Use stable identifiers to connect these records. Keep descriptive course information separate from term-specific sections. Keep student-owned data separate from shared course catalog records.

For each fact, distinguish its origin from its interpretation. “Official source” describes evidence; “Proposed plan” describes a recommendation. Either can also require personal review. Fictional information remains labeled “Demo data” wherever it appears.

## 5. Where data comes from

| Information | Initial prototype | Later pilot |
|---|---|---|
| Student requirements | One internally consistent fictional audit and manual-entry fixture. | Student-reviewed audit information plus program rules for supported programs. |
| Equivalencies | Clearly fictional directional mappings. | Official records checked for the relevant direction and effective period. |
| Class sections | Fictional sections with known conflicts and missing-data cases. | Official term-specific class information obtained through a supported method. |
| Travel and access | Fictional records with clear labels. | Identified route and accessibility sources with observation times. |
| ePermit instructions | Links to current official guidance. | Maintained official guidance with dates and campus-specific references where needed. |

CUNY's Transfer Explorer supplies transfer information, and Global Search supports class searches across colleges. [1][2] These public tools are reference sources; reliable automated access still needs investigation. Do not build the project around an assumed public API.

Begin a real-data pilot with a small set of supported programs and colleges. Publish the coverage, refresh information, and missing fields. Expand coverage as records can be maintained reliably.

## 6. Technical architecture

| Component | Proposed choice | Purpose |
|---|---|---|
| Website and server endpoints | Next.js with TypeScript. | Keep screens and application requests in one project. [4] |
| Prototype data | Versioned JSON fixtures behind a data-access interface. | Build and test the complete journey without depending on live integrations. |
| Persistent database and sign-in | Supabase Postgres and Auth for the pilot. | Save accounts, academic records, preferences, and plans. [5][6] |
| AI service | One model provider called from the server. | Audit extraction, request interpretation, and explanations. |
| Rules engine | TypeScript modules independent of the model. | Apply represented academic rules, find conflicts, and rank options. |
| Travel integration | A replaceable route provider selected after validation. | Supply route estimates without tying the rest of the application to one provider. |
| Plan export | A print-friendly webpage first. | Let students save a readable PDF using their browser. |

Organize the code into interface components, server endpoints, academic rules, equivalency search, schedule checking, ranking, AI tools, and data providers. Keep fictional and official datasets clearly distinguishable.

The server should validate requests and model outputs. Query course identifiers returned by the data provider rather than accepting invented identifiers from model text. Keep API credentials on the server and provide a clear failure state when an external service is unavailable.

For saved student data, enforce ownership on reads and writes. Supabase's row-level policies can support that separation. [7] Before enabling personal audit uploads, provide private storage, a deletion path, file limits, and clear information about what is sent to the model. Avoid logging raw audits or unnecessary personal identifiers.

## 7. Development order

| Phase | Build | Finished when |
|---|---|---|
| 1. Course search | Course records, directional mappings, term sections, search, and result details. | A needed course returns only matching sections for the selected term. |
| 2. Schedule and ranking | Availability input, conflict checks, format filters, comparison, and preference ranking. | Changing a student's hours produces understandable changes in the results. |
| 3. Academic planner | Manual/sample audit review, requirement checks, next-semester suggestions, and whole-plan validation. | A reviewed requirement connects to a course, a section, and a conflict-checked plan. |
| 4. AI assistance | PDF extraction, structured review, chat tools, and grounded explanations. | Extraction can be corrected and chat explains the actual results. |
| 5. Complete first version | Saved sample plans, print export, ePermit guidance, accessible screens, and failure handling. | The full sample journey works on a phone and computer. |
| 6. Limited real-data pilot | Verified records, accounts, private academic data handling, suitable travel sources, and refresh processes. | Supported cases have traceable sources and students can manage their own saved data. |

Treat phases as completion milestones. Estimate dates after choosing the team size, available hours, and data-access approach.

## 8. Acceptance checks

The first working version should pass these meaningful cases:

1. Two similarly named courses without a mapping are not called equivalent.
2. A host-to-home mapping is not automatically accepted in the opposite direction.
3. A valid mapping without an offered section does not appear as a class available in that term.
4. A missing prerequisite blocks an unconditional suggestion; an in-progress prerequisite is clearly conditional.
5. A satisfied requirement is not recommended again, and credit totals follow the stored rules.
6. All required section meetings and linked components are included in conflict checks.
7. Adding a class rechecks the whole plan, including travel buffers when route information is available.
8. Unknown meeting, seat, or access information is not silently converted into a confirmed match.
9. Preference changes affect ranking without overriding hard constraints.
10. The assistant answers from application records and identifies questions it cannot resolve.
11. The exported plan matches the selected sections, assumptions, and data labels.
12. Before a real-user pilot, one account cannot read or change another student's academic records or plans.

## 9. Later additions

Add broader official data coverage, live seat information where supported, opt-in seat alerts, calendar export, additional tested languages, richer route comparison, longer-term degree planning, and community-to-senior-college transfer planning after the first journey works reliably.

## References

1. CUNY transfer tools.
2. CUNY Global Search FAQ.
3. CUNY ePermit guidance.
4. Next.js App Router documentation.
5. Supabase database documentation.
6. Supabase Auth documentation.
7. Supabase row-level security documentation.

> The original brief lists reference titles only, without URLs.
