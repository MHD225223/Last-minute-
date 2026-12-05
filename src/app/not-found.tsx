import Link from "next/link";
export default function NotFound() {
  return (
    <main id="main" className="container">
      <h1>Course not found</h1>
      <p>This page is unavailable. Search current CUNY listings to continue.</p>
      <Link className="text-link" href="/search">
        Return to course search
      </Link>
    </main>
  );
}
