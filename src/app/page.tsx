import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, FileUp, MapPin, Route, TrainFront, NotebookTabs } from "lucide-react";
import { QuickFinder, WorkspaceSummary } from "@/components/workspace/overview";

const resources = [
  { href: "/pathways", title: "Transfer pathways", description: "Explore routes from your associate degree to a senior college.", icon: Route, color: "lilac" },
  { href: "/mobility", title: "Commute & access", description: "Check travel options, campus entrances, and elevator information.", icon: TrainFront, color: "mint" },
  { href: "/epermit", title: "ePermit guide", description: "Follow the steps from course approval to host-college registration.", icon: NotebookTabs, color: "sand" },
];

export default function Home() {
  return (
    <main id="main" className="container overview">
      <section className="degree-hero" aria-labelledby="home-title">
        <div className="hero-photo"><Image src="/images/city-college.webp" alt="The stone arches and towers of Shepard Hall at City College" fill sizes="(max-width: 640px) 100vw, 45vw" preload /></div>
        <div className="hero-copy">
          <h1 id="home-title">Your path to<br /><em>graduation.</em></h1>
          <p>Turn your DegreeWorks audit into a semester plan, then find CUNY classes that fit your life.</p>
          <div className="hero-actions"><Link className="hero-primary" href="/degree#upload"><FileUp size={18} aria-hidden="true" />Upload an audit</Link><Link className="hero-manual" href="/degree#manual">Enter courses manually <ArrowRight size={15} aria-hidden="true" /></Link></div>
        </div>
        <Link className="photo-credit" href="/sources#photography"><MapPin size={12} aria-hidden="true" />Shepard Hall, City College</Link>
      </section>
      <div className="overview-grid"><QuickFinder /><WorkspaceSummary /></div>
      <section className="home-resources" aria-labelledby="home-resources"><h2 id="home-resources">College resources</h2>
        <div className="resource-grid">{resources.map(item => <Link className="resource-tile" key={item.href} href={item.href}>
          <span className={`tile-icon ${item.color}`}><item.icon size={21} strokeWidth={1.8} aria-hidden="true" /></span>
          <ArrowUpRight className="tile-arrow" size={16} aria-hidden="true" /><h3>{item.title}</h3><p>{item.description}</p>
        </Link>)}</div>
      </section>
    </main>
  );
}
