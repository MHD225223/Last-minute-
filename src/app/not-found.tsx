import Link from "next/link";
export default function NotFound() {
  return <main id="main" className="container"><div className="page-head"><h1>Page unavailable</h1><p>Continue from your student workspace or look up a CUNY course.</p></div><div className="toolbar"><Link className="button" href="/">Open workspace</Link><Link className="button secondary" href="/finder">Find courses</Link></div></main>;
}
