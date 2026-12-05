import type { Metadata } from "next";
import Link from "next/link";
import { PermitChecklist } from "@/components/workspace/permit-checklist";
import "../resources.css";

export const metadata: Metadata = { title: "ePermit guide" };
export default function PermitPage() {
  return <main id="main" className="container resource-page">
    <header className="page-head"><p className="eyebrow">Taking a class at another CUNY college</p><h1>ePermit guide</h1><p>Use this checklist to prepare your request, then register with the host college after approval.</p></header>
    <div className="guide-grid"><PermitChecklist />
      <aside className="panel guide-aside"><h2>Bring to your advisor</h2><ul><li>The requirement and home course you need.</li><li>The host course, class number, and semester.</li><li>The transfer rule, any conditions, and the date you checked the section.</li></ul><Link href="/plan" className="text-link">Open saved semester</Link></aside>
    </div>
    <section className="panel onward-panel"><div><h2>Official instructions</h2><p>Your home college determines eligibility. Approval gives permission to take the course. The host college handles registration, which depends on an available seat.</p><div className="source-links"><a href="https://www.cuny.edu/about/administration/offices/registrar/resources/epermit/">CUNY ePermit rules</a><a href="https://kbcc.cuny.edu/registrar/e-permit.html">CUNYfirst filing walkthrough</a></div></div></section>
  </main>;
}
