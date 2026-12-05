import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { getBmccPaths, publishedPaths, reviewedSourcesDate } from "@/lib/pathways/directory";
import { PathwayBrowser } from "@/components/workspace/pathways";
import "../resources.css";

export const metadata: Metadata = { title: "Transfer pathways" };
async function Directory() {
  await connection();
  const bmcc = await getBmccPaths().catch(() => null);
  return <PathwayBrowser paths={[...(bmcc?.paths ?? []), ...publishedPaths]} observedAt={bmcc?.checkedAt ?? null} reviewed={reviewedSourcesDate} />;
}

export default function Pathways() {
  return <main id="main" className="container resource-page">
    <header className="page-head"><p className="eyebrow">College transfer</p><h1>Transfer pathways</h1><p>Find published agreements connecting an associate program to a bachelor’s degree at a senior CUNY college.</p></header>
    <Suspense fallback={<p role="status" className="panel">Reading program agreements from BMCC…</p>}><Directory /></Suspense>
  </main>;
}
