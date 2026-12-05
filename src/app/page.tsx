import Link from "next/link";
export default function Home() {
  return (
    <main id="main" className="container hero">
      <p className="eyebrow">YOUR NEXT SEMESTER, WITH OPTIONS</p>
      <h1>
        Find a course.
        <br />
        Keep moving forward.
      </h1>
      <p className="intro">
        Explore equivalent courses beyond your home campus. See the class
        details and the evidence behind each option, all in one place.
      </p>
      <Link className="button" href="/search">
        Explore courses <span aria-hidden="true">↗</span>
      </Link>
      <p className="muted">No account or academic audit needed.</p>
      <p>
        <Link className="text-link" href="/plan">
          Build a semester with the sample record →
        </Link>
      </p>
      <p>
        <Link className="text-link" href="/audit">
          Review the sample degree audit →
        </Link>{" "}
        ·{" "}
        <Link className="text-link" href="/profile">
          Set your availability and preferences →
        </Link>
      </p>
      <section className="coverage">
        <h2>A small demo. A clearer path.</h2>
        <p>
          Try College Algebra at Demo Home College for Spring 2027. Explore a
          daytime section, an evening class with a linked lab, and an option
          that needs confirmation.
        </p>
        <p>
          <strong>Demo data only.</strong> All colleges, mappings, sections, and
          seat records are fictional. This prototype does not establish degree
          applicability or ePermit approval.
        </p>
      </section>
    </main>
  );
}
