import { Suspense } from "react";
import { FinderWorkspace } from "@/components/finder/finder-workspace";

export const metadata = { title: "Cross-CUNY course finder" };

export default function FinderPage() {
  return (
    <main id="main" className="container">
      <header className="page-head">
        <h1>Cross-CUNY course finder</h1>
        <p>Find a class at another CUNY college that transfers back to the course you need.</p>
      </header>
      <Suspense fallback={<p role="status">Loading the course finder…</p>}>
        <FinderWorkspace />
      </Suspense>
    </main>
  );
}
