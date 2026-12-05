import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { getDirectory } from "@/lib/cuny/service";
import {
  getTransferColleges,
  getTransferSubjects,
  getTransferCourses,
  getIncomingRules,
} from "@/lib/cuny/transfer-service";

async function loadChoices(college: string, subject: string, course: string) {
  try {
    const [colleges, directory] = await Promise.all([
      getTransferColleges(),
      getDirectory(),
    ]);
    const subjects = colleges.some((c) => c.id === college)
      ? await getTransferSubjects(college)
      : [];
    const courses = subjects.some((s) => s.id === subject)
      ? await getTransferCourses(college, subject)
      : [];
    const evidence = courses.some((c) => c.id === course)
      ? await getIncomingRules(college, subject, course)
      : undefined;
    return { colleges, directory, subjects, courses, evidence };
  } catch {
    return null;
  }
}
async function Equivalencies({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await connection();
  const params = await searchParams;
  const value = (key: string) =>
    typeof params[key] === "string" ? params[key] : "";
  const college = value("college"),
    subject = value("subject"),
    course = value("course"),
    term = value("term");
  const data = await loadChoices(college, subject, course);
  if (!data)
    return (
      <main id="main" className="container">
        <h1>Transfer source is unavailable</h1>
        <p role="alert">
          The official equivalency source could not be read. No mappings have
          been invented or inferred.
        </p>
        <a
          href="https://explorer.cuny.edu/course-transfer"
          target="_blank"
          rel="noreferrer"
        >
          Use CUNY Transfer Explorer directly
        </a>
      </main>
    );
  const { colleges, directory, subjects, courses, evidence } = data;
  const selectedTerm = directory.terms.find((t) => t.id === term);
  return (
    <main id="main" className="container">
      <p className="eyebrow">HOST COURSE → HOME COLLEGE</p>
      <h1>Find another way to take your course.</h1>
      <p className="intro">
        Start with the course you need at your home college. Degree Path Copilot reads
        incoming transfer rules from CUNY Transfer Explorer, then helps you find
        actual host-college sections.
      </p>
      <form action="/equivalencies" className="search-form">
        <label>
          Home college
          <select name="college" defaultValue={college} required>
            <option value="">Choose your home college</option>
            {colleges.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Home subject
          <select
            name="subject"
            defaultValue={subjects.some((s) => s.id === subject) ? subject : ""}
          >
            <option value="">Load subjects first</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.id} · {s.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Home course
          <select
            name="course"
            defaultValue={courses.some((c) => c.id === course) ? course : ""}
          >
            <option value="">Load courses first</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.code} · {c.title}
              </option>
            ))}
          </select>
        </label>
        <button>Update choices</button>
        <label>
          Semester for host sections
          <select name="term" defaultValue={term}>
            <option value="">Choose a semester</option>
            {directory.terms.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
      </form>
      <p className="notice">
        Source:{" "}
        <a
          href="https://explorer.cuny.edu/course-transfer"
          target="_blank"
          rel="noreferrer"
        >
          CUNY Transfer Explorer
        </a>
        . This is the host-to-home direction. The source page does not publish
        the rules’ effective dates here; confirm applicability to your term and
        program. A mapping does not establish that a section is offered or that
        an ePermit is approved.
      </p>
      {!evidence ? (
        <section className="coverage">
          <h2>Choose your needed home course</h2>
          <p>
            Update the choices after selecting a college, then a subject, then a
            course. Each list comes from the official source.
          </p>
        </section>
      ) : (
        <>
          <h2>Incoming options for {evidence.course.code}</h2>
          <p className="muted">
            Checked{" "}
            {new Date(evidence.checkedAt).toLocaleString("en-US", {
              timeZone: "America/New_York",
            })}{" "}
            ·{" "}
            <a href={evidence.sourceUrl} target="_blank" rel="noreferrer">
              View the exact source evidence
            </a>
          </p>
          {evidence.rules.length === 0 && (
            <p className="coverage">
              No readable incoming mapping was published for this course.
              Confirm with your college; absence here does not establish that
              transfer credit is impossible.
            </p>
          )}
          {evidence.rules.map((rule, index) => (
            <section key={index} className="coverage">
              <h3>Recognized at your home college</h3>
              {rule.home.map((home, i) => (
                <div key={i}>
                  <p>
                    <strong>{home.courseCodes.join(" + ")}</strong> ·{" "}
                    {home.collegeName}
                  </p>
                  {home.details.map((detail) => (
                    <p key={detail} className="muted">
                      {detail}
                    </p>
                  ))}
                </div>
              ))}
              {rule.home.reduce(
                (total, home) => total + home.courseCodes.length,
                0,
              ) > 1 && (
                <p className="warning">
                  This rule awards a combination of home courses. Review the
                  full combination in the source.
                </p>
              )}
              <h3>If you take one of these host options</h3>
              {rule.hosts.map((host, i) => (
                <article className="result" key={i}>
                  <div>
                    <h4>{host.courseCodes.join(" + ")}</h4>
                    <p>{host.collegeName}</p>
                    {host.details.map((detail) => (
                      <p className="muted" key={detail}>
                        {detail}
                      </p>
                    ))}
                    {host.courseCodes.length > 1 && (
                      <p className="warning">
                        All courses in this host combination may be required. Do
                        not substitute just one.
                      </p>
                    )}
                  </div>
                  <div className="result-actions">
                    {selectedTerm ? (
                      host.subjectIds.map((subjectId) => (
                        <Link
                          key={subjectId}
                          className="text-link"
                          href={`/search?${new URLSearchParams({ college: host.collegeId, term: selectedTerm.id, subject: subjectId, ...(host.courseCodes.length === 1 ? { q: host.courseCodes[0] } : {}) })}`}
                        >
                          Find host sections →
                        </Link>
                      ))
                    ) : (
                      <p className="muted">
                        Choose a semester above to look for host sections.
                      </p>
                    )}
                  </div>
                </article>
              ))}
            </section>
          ))}
        </>
      )}
    </main>
  );
}
export default function Page(props: Parameters<typeof Equivalencies>[0]) {
  return (
    <Suspense
      fallback={
        <main id="main" className="container">
          <p role="status">Loading official transfer evidence...</p>
        </main>
      }
    >
      <Equivalencies {...props} />
    </Suspense>
  );
}
