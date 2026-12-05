import Link from "next/link";
export default function Home() {
  return (
    <main id="main" className="container hero">
      <p className="eyebrow">YOUR NEXT SEMESTER, WITH OPTIONS</p>
      <h1>
        Find your next course.
        <br />
        Build a week that works.
      </h1>
      <p className="intro">
        Search real CUNY class listings, compare meetings and instruction
        formats, and build a semester around your commitments.
      </p>
      <div className="toolbar">
        <Link className="button" href="/search">
          Find CUNY classes ↗
        </Link>
        <Link className="secondary button" href="/plan">
          My semester
        </Link>
      </div>
      <section className="coverage">
        <h2>Start with the source.</h2>
        <p>
          College choices, semesters, subjects, and sections come from CUNY
          Global Search. Each class keeps its source link and the time it was
          checked.
        </p>
        <p>
          Course availability, transfer equivalency, and degree applicability
          are separate questions. PathPilot checks recorded meeting overlaps and
          keeps unverified academic, travel, and accessibility information
          visible.
        </p>
      </section>
    </main>
  );
}
