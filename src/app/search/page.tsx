import { Suspense } from "react";
import Link from "next/link";
import { demoProvider } from "@/lib/data/provider";
import { MeetingList, deliveryLabel } from "@/components/meeting-list";

async function Search({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const value = (key: string, fallback: string) =>
    typeof params[key] === "string" ? params[key] : fallback;
  const college = value("college", "col-home");
  const query = value("q", "");
  const term = value("term", "2027-spring");
  const courses = demoProvider.searchCourses(college, query);
  const { catalog } = demoProvider;
  const valid =
    catalog.colleges.some((c) => c.id === college) &&
    catalog.terms.some((t) => t.id === term);
  return (
    <main id="main" className="container">
      <p className="eyebrow">COURSE EXPLORER</p>
      <h1>More ways to take your next course.</h1>
      <p className="intro">
        Search a course at your home college to see explicit host-to-home
        mappings and term offerings.
      </p>
      <form action="/search" className="search-form">
        <label>
          Home college
          <select name="college" defaultValue={college}>
            {catalog.colleges.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Course code or title
          <input
            name="q"
            defaultValue={query}
            placeholder="Try MATH 101 or algebra"
          />
        </label>
        <label>
          Semester
          <select name="term" defaultValue={term}>
            {catalog.terms.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
        <button type="submit">Find options</button>
      </form>
      <p className="notice">
        Demo data · 3 fictional colleges · Spring and Fall 2027. No live
        enrollment, commute, or accessibility data. Schedule and prerequisite
        checks are not yet available.
      </p>
      {!valid ? (
        <section className="coverage">
          <h2>Choose a supported college and semester</h2>
          <p>Use the form to search this demo’s coverage.</p>
        </section>
      ) : courses.length === 0 ? (
        <section className="coverage">
          <h2>No courses found</h2>
          <p>
            Try a shorter course code or title, or choose another home college.
          </p>
        </section>
      ) : (
        courses.map((course) => {
          const mappings = demoProvider.findEquivalents(course.id, term);
          const options = mappings.flatMap((r) =>
            r.sections.map((section) => ({
              ...r,
              section,
              detail: demoProvider.getSection(section.id)!,
            })),
          );
          const known = options.filter(
            (o) =>
              o.detail.uncertainties.length === 0 &&
              o.equivalency.conditions.length === 0,
          );
          const uncertain = options.filter(
            (o) =>
              o.detail.uncertainties.length > 0 ||
              o.equivalency.conditions.length > 0,
          );
          return (
            <section className="course-group" key={course.id}>
              <div className="section-heading">
                <div>
                  <p className="eyebrow">HOME COURSE · DEMO DATA</p>
                  <h2>
                    {course.code} · {course.title}
                  </h2>
                </div>
                <span>{course.credits} home credits</span>
              </div>
              {mappings.length === 0 && (
                <p className="coverage">
                  No explicit equivalency is recorded for this course and
                  semester. Similar course titles do not establish equivalency.
                </p>
              )}
              {[
                { title: "Offered sections", items: known },
                { title: "Needs confirmation", items: uncertain },
              ].map(
                (group) =>
                  group.items.length > 0 && (
                    <div key={group.title}>
                      <h3>
                        {group.title}{" "}
                        <span className="muted">({group.items.length})</span>
                      </h3>
                      {group.items.map((o) => (
                        <article
                          className="result"
                          key={`${o.equivalency.id}-${o.section.id}`}
                        >
                          <div>
                            <p className="muted">
                              {
                                catalog.colleges.find(
                                  (c) => c.id === o.hostCourse.collegeId,
                                )?.name
                              }{" "}
                              · Demo data
                            </p>
                            <h4>
                              {o.hostCourse.code} · Section{" "}
                              {o.section.sectionCode}
                            </h4>
                            <p>
                              {deliveryLabel[o.section.delivery]} ·{" "}
                              {o.hostCourse.credits} host credits · Seats:{" "}
                              {o.section.seatStatus}
                            </p>
                            <MeetingList
                              sections={[o.section, ...o.detail.linkedSections]}
                            />
                            <p className="muted">
                              Recognized as {course.code} at your home college.
                            </p>
                            {[
                              ...o.detail.uncertainties,
                              ...o.equivalency.conditions,
                            ].map((reason) => (
                              <p className="warning" key={reason}>
                                {reason}
                              </p>
                            ))}
                          </div>
                          <Link
                            className="text-link"
                            href={`/courses/${o.section.id}?home=${course.id}`}
                          >
                            View details →
                          </Link>
                        </article>
                      ))}
                    </div>
                  ),
              )}
              {mappings
                .filter((r) => r.sections.length === 0)
                .map((r) => (
                  <aside className="coverage" key={r.equivalency.id}>
                    <h3>{r.hostCourse.code} · Mapping only</h3>
                    <p>
                      No offered section is known for this semester. This is not
                      an available class.
                    </p>
                  </aside>
                ))}
            </section>
          );
        })
      )}
    </main>
  );
}

export default function Page(props: Parameters<typeof Search>[0]) {
  return (
    <Suspense
      fallback={
        <main id="main" className="container">
          <p role="status">Loading course information?</p>
        </main>
      }
    >
      <Search {...props} />
    </Suspense>
  );
}
