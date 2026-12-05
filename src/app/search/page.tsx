import { Suspense } from "react";
import { connection } from "next/server";
import { getDirectory, getSections, getSubjects } from "@/lib/cuny/service";
import { LiveResults } from "@/components/live-results";

async function Search({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await connection();
  const params = await searchParams;
  const value = (key: string) =>
    typeof params[key] === "string" ? params[key] : "";
  const college = value("college");
  const term = value("term");
  const subject = value("subject");
  const data = await loadSearch(college, term, subject);
  if (!data) return <Unavailable />;
  const { directory, selectedCollege, selectedTerm, subjects, result } = data;
  return (
    <main id="main" className="container">
      <p className="eyebrow">CUNY COURSE EXPLORER</p>
      <h1>Real classes. Your next semester.</h1>
      <p className="intro">
        Browse current listings from CUNY Global Search. Choose a college and
        semester to load its subjects, then search the subject’s undergraduate
        sections.
      </p>
      <form action="/search" className="search-form">
        <label>
          College
          <select name="college" defaultValue={college} required>
            <option value="">Choose a college</option>
            {directory.colleges.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Semester
          <select name="term" defaultValue={term} required>
            <option value="">Choose a semester</option>
            {directory.terms.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Subject
          <select
            name="subject"
            defaultValue={subjects.some((s) => s.id === subject) ? subject : ""}
          >
            <option value="">Load subjects first</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <button>{subjects.length ? "Find sections" : "Load subjects"}</button>
      </form>
      <p className="notice">
        Source:{" "}
        <a href={directory.sourceUrl} target="_blank" rel="noreferrer">
          CUNY Global Search
        </a>{" "}
        · {directory.colleges.length} colleges currently listed · Undergraduate
        sections · Source directory checked{" "}
        {new Date(directory.checkedAt).toLocaleString("en-US", {
          timeZone: "America/New_York",
        })}
        . Results may be cached for up to two minutes.
      </p>
      {result ? (
        <>
          <h2>
            {selectedCollege!.name} · {selectedTerm!.name} ·{" "}
            {result.subjectName}
          </h2>
          <LiveResults
            key={`${college}-${term}-${subject}-${value("q")}`}
            sections={result.sections}
            subjectId={subject}
            initialQuery={value("q")}
          />
        </>
      ) : (
        <section className="coverage">
          <h2>
            {subjects.length
              ? "Choose a subject to see its classes"
              : "Start with your college and semester"}
          </h2>
          <p>
            {subjects.length
              ? "The subject list above comes from the selected college’s current Global Search options."
              : "College names and available semesters are read from CUNY’s official search. No fictional colleges or sections are used."}
          </p>
        </section>
      )}
    </main>
  );
}

async function loadSearch(college: string, term: string, subject: string) {
  try {
    const directory = await getDirectory();
    const selectedCollege = directory.colleges.find((c) => c.id === college);
    const selectedTerm = directory.terms.find((t) => t.id === term);
    const subjects =
      selectedCollege && selectedTerm ? await getSubjects(college, term) : [];
    const result =
      subject && subjects.some((s) => s.id === subject)
        ? await getSections(college, term, subject)
        : undefined;
    return { directory, selectedCollege, selectedTerm, subjects, result };
  } catch {
    return null;
  }
}

function Unavailable() {
  return (
    <main id="main" className="container">
      <h1>Official course search is unavailable</h1>
      <p role="alert">
        The CUNY source could not be reached or its page format changed. No
        sample data has been substituted.
      </p>
      <p>
        <a href="/search">Retry search</a> or{" "}
        <a
          href="https://globalsearch.cuny.edu/CFGlobalSearchTool/search.jsp"
          target="_blank"
          rel="noreferrer"
        >
          use CUNY Global Search directly
        </a>
        .
      </p>
    </main>
  );
}
export default function Page(props: Parameters<typeof Search>[0]) {
  return (
    <Suspense
      fallback={
        <main id="main" className="container">
          <p role="status">Loading official CUNY course information...</p>
        </main>
      }
    >
      <Search {...props} />
    </Suspense>
  );
}
