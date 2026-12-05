"use client";

import { useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, BookOpen, Search, CalendarDays, Route, TrainFront, NotebookTabs, LibraryBig, Sparkles, Menu, X, ChevronRight, Compass } from "lucide-react";

const primary = [
  { href: "/", title: "Overview", icon: LayoutDashboard },
  { href: "/degree", title: "My degree path", icon: BookOpen },
  { href: "/finder", title: "Course finder", icon: Search },
  { href: "/plan", title: "Saved semester", icon: CalendarDays },
];
const resources = [
  { href: "/pathways", title: "Transfer pathways", icon: Route },
  { href: "/mobility", title: "Commute & access", icon: TrainFront },
  { href: "/epermit", title: "ePermit guide", icon: NotebookTabs },
];

function Brand() {
  return <Link href="/" className="workspace-brand"><span className="brand-compass"><Compass size={25} strokeWidth={1.8} aria-hidden="true" /></span><span>Degree Path <small>Copilot</small></span></Link>;
}

function NavigationLinks({ path, onNavigate }: { path: string; onNavigate?: () => void }) {
  return (
    <nav className="workspace-links" aria-label="Workspace navigation">
      {[{ name: "My workspace", links: primary }, { name: "CUNY resources", links: resources }].map(group => (
        <div className="rail-group" key={group.name}>
          <p>{group.name}</p>
          {group.links.map(item => {
            const active = path === item.href || item.href === "/finder" && ["/search", "/equivalencies"].includes(path);
            return <Link key={item.href} href={item.href} prefetch={false} onClick={onNavigate} aria-current={active ? "page" : undefined}><item.icon size={18} strokeWidth={1.8} aria-hidden="true" />{item.title}</Link>;
          })}
        </div>
      ))}
      <Link className="rail-source" href="/sources" aria-current={path === "/sources" ? "page" : undefined} onClick={onNavigate}><LibraryBig size={18} aria-hidden="true" />Sources & privacy</Link>
    </nav>
  );
}

export function AppNavigation() {
  const path = usePathname();
  const menu = useRef<HTMLDialogElement>(null);
  const current = [...primary, ...resources].find(item => item.href === path)?.title ??
    ({ "/sources": "Sources & privacy", "/search": "Class listings", "/equivalencies": "Transfer rules" }[path] ?? "Workspace");
  return <>
    <aside className="workspace-rail"><Brand /><NavigationLinks path={path} /></aside>
    <header className="workspace-bar">
      <button type="button" className="menu-toggle" aria-label="Open navigation" onClick={() => menu.current?.showModal()}><Menu size={21} aria-hidden="true" /></button>
      <Link href="/" className="mobile-wordmark" aria-label="Degree Path Copilot overview">Degree Path <b>Copilot</b></Link>
      <div className="workspace-crumb"><span>Student workspace</span><ChevronRight size={14} aria-hidden="true" /><strong>{current}</strong></div>
      <button type="button" className="copilot-trigger" onClick={() => window.dispatchEvent(new Event("degreepath:open-copilot"))}><Sparkles size={16} aria-hidden="true" />Ask Copilot</button>
    </header>
    <dialog ref={menu} className="mobile-rail" aria-label="Navigation" onClick={event => { if (event.target === event.currentTarget) menu.current?.close(); }}>
      <div className="mobile-rail-head"><span className="rail-name">Degree Path Copilot</span><button type="button" className="icon-button" aria-label="Close navigation" onClick={() => menu.current?.close()}><X size={21} /></button></div>
      <NavigationLinks path={path} onNavigate={() => menu.current?.close()} />
    </dialog>
  </>;
}
