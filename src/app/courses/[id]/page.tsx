import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { demoProvider } from "@/lib/data/provider";
import { MeetingList, deliveryLabel } from "@/components/meeting-list";

async function Details({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const { home } = await searchParams;
  const detail = demoProvider.getSection(id);
  if (!detail) notFound();
  const { section, linkedSections, uncertainties } = detail;
  const { catalog } = demoProvider;
  const course = catalog.courses.find((c) => c.id === section.courseId)!;
  const mapping =
    typeof home === "string"
      ? demoProvider
          .findEquivalents(home, section.termId)
          .find((r) => r.sections.some((s) => s.id === id))
      : undefined;
  const evidence = catalog.evidence.find(
    (e) => e.id === mapping?.equivalency.evidenceId,
  );
  return (
    <main id="main" className="container detail">
      <Link className="text-link" href={`/search?term=${section.termId}`}>
        ← Back to course search
      </Link>
      <p className="eyebrow">COURSE DETAILS · DEMO DATA</p>
      <h1>
        {course.code}: {course.title}
      </h1>
      <p className="intro">
        {catalog.colleges.find((c) => c.id === course.collegeId)?.name} ·
        Section {section.sectionCode}
      </p>
      <section className="coverage">
        <h2>Section at a glance</h2>
        <p>
          {catalog.terms.find((t) => t.id === section.termId)?.name} ·{" "}
          {deliveryLabel[section.delivery]} · {course.credits} credits
        </p>
        <p>
          Seats: {section.seatStatus} · Fictional observation:{" "}
          {section.checkedAt}
        </p>
        <MeetingList sections={[section, ...linkedSections]} />
        {uncertainties.map((reason) => (
          <p key={reason} className="warning">
            {reason}
          </p>
        ))}
        <p>
          All meeting times use America/New_York. Travel and classroom
          accessibility are unknown.
        </p>
      </section>
      <section className="coverage">
        <h2>Equivalency evidence</h2>
        {mapping ? (
          <>
            <p>
              <strong>
                {course.code} → {mapping.homeCourse.code}
              </strong>{" "}
              at{" "}
              {
                catalog.colleges.find(
                  (c) => c.id === mapping.homeCourse.collegeId,
                )?.name
              }
              .
            </p>
            <p>
              Host credits: {course.credits}. Recognized home-course credits:{" "}
              {mapping.homeCourse.credits}.
            </p>
            <p>
              Effective {mapping.equivalency.effectiveFrom} through{" "}
              {mapping.equivalency.effectiveTo ?? "no recorded end date"}. This
              mapping does not apply in reverse.
            </p>
            <p>
              Conditions:{" "}
              {mapping.equivalency.conditions.join("; ") ||
                "None recorded in demo."}
            </p>
            {evidence ? (
              <>
                <p>{evidence.fact}</p>
                <p className="muted">
                  Source: {evidence.source} · Checked {evidence.checkedAt} ·
                  Demo data
                </p>
              </>
            ) : (
              <p className="warning">
                Supporting evidence is missing. Confirm the mapping.
              </p>
            )}
          </>
        ) : (
          <p>
            No valid home-course mapping was selected. Return to search to
            choose a course.
          </p>
        )}
      </section>
      <p className="notice">
        Fictional demonstration only. Prerequisites, personal degree
        applicability, schedule conflicts, and ePermit approval have not been
        checked. This app does not register you for a class.
      </p>
    </main>
  );
}

export default function Page(props: Parameters<typeof Details>[0]) {
  return (
    <Suspense
      fallback={
        <main id="main" className="container">
          <p role="status">Loading course information?</p>
        </main>
      }
    >
      <Details {...props} />
    </Suspense>
  );
}
