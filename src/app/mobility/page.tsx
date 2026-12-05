import type { Metadata } from "next";
import { Suspense } from "react";
import { MobilityPlanner } from "@/components/mobility/planner";
import { getCampus } from "@/lib/mobility/campuses";
import { finderReturnHref } from "@/lib/mobility/finder-return";
import { transitousEnabled } from "@/lib/mobility/service";

export const metadata: Metadata = { title: "Commute & accessibility" };
type Query = Promise<{ college?: string | string[]; back?: string | string[] }>;

async function RequestedCampus({ query }: { query: Query }) {
  const { college, back } = await query;
  const id = typeof college === "string" ? getCampus(college)?.id : undefined;
  return <MobilityPlanner key={id ?? String(Boolean(college))} initialCollege={id ?? ""}
    unknownCollege={college !== undefined && !id} routingAvailable={transitousEnabled()} returnHref={finderReturnHref(back)} />;
}

export default function MobilityPage({ searchParams }: { searchParams: Query }) {
  return (
    <main id="main" className="container">
      <header className="page-head">
        <h1>Commute &amp; accessibility</h1>
        <p>Plan your trip to class and check the entrance you’ll use when you arrive.</p>
      </header>
      <Suspense fallback={<p className="notice" role="status">Loading the campus planner…</p>}>
        <RequestedCampus query={searchParams} />
      </Suspense>
    </main>
  );
}
