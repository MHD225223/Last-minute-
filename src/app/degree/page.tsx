import type { Metadata } from "next";
import { DegreeWorkspace } from "@/components/degree/DegreeWorkspace";
import "./degree.css";

export const metadata: Metadata = {
  title: "My degree path",
  description: "Review your academic record and build a proposed term-by-term degree plan.",
};

export default function DegreePage() {
  return (
    <main id="main" className="container">
      <div className="degree-workspace">
        <header className="page-head">
          <h1>Degree Path Copilot</h1>
          <p>Review your academic record and build a term-by-term plan to discuss with your advisor.</p>
        </header>
        <DegreeWorkspace />
      </div>
    </main>
  );
}
