import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
export const metadata: Metadata = {
  title: "PathPilot | Your next course",
  description:
    "Explore equivalent courses and plan your next semester. Fictional demonstration for CUNY students.",
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <a className="skip" href="#main">
          Skip to content
        </a>
        <header className="header">
          <Link className="brand" href="/">
            <span aria-hidden="true">↗</span> PathPilot
          </Link>
          <nav aria-label="Main navigation">
            <Link href="/profile">My profile</Link>
            <Link href="/audit">My audit</Link>
            <Link href="/search">Course search</Link>
            <Link href="/plan">My semester</Link>
            <span className="badge">Demo data</span>
          </nav>
        </header>
        {children}
        <footer className="container footer">
          Built around your next step.{" "}
          <span>Fictional prototype · America/New_York</span>
        </footer>
      </body>
    </html>
  );
}
