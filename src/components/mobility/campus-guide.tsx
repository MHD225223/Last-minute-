import { useSyncExternalStore } from "react";
import { Accessibility, ArrowUpRight, Building2, MapPin, TrainFront } from "lucide-react";
import { CAMPUS_CHECKED, CAMPUS_SOURCE, CUNY_MAP, MTA_OUTAGES, MTA_PLANNER, type Campus } from "@/lib/mobility/campuses";
import { clearMobilitySummary, getMobilitySummary, MOBILITY_CHANGE_EVENT } from "@/lib/mobility/summary";
import { nyTime } from "@/lib/mobility/time";
import styles from "./mobility.module.css";

export function SourceLink({ href, children }: { href: string; children: React.ReactNode }) {
  return <a className={styles.source} href={href} target="_blank" rel="noreferrer">
    {children}<ArrowUpRight aria-hidden="true" size={14} />
  </a>;
}

function subscribe(listener: () => void) {
  window.addEventListener(MOBILITY_CHANGE_EVENT, listener);
  const timer = window.setInterval(listener, 30_000);
  return () => { window.removeEventListener(MOBILITY_CHANGE_EVENT, listener); window.clearInterval(timer); };
}

function SessionChoice({ id }: { id: string }) {
  const choice = useSyncExternalStore(subscribe, () => {
    const trip = getMobilitySummary(id);
    return trip ? trip.minutes + " min · checked " + nyTime(trip.checkedAt, true) : "";
  }, () => "");
  if (!choice) return null;
  return <section className={styles.block}>
    <h3>Chosen for course comparisons</h3><p>{choice}</p>
    <button type="button" className={styles.textButton} onClick={() => clearMobilitySummary(id)}>Remove estimate</button>
  </section>;
}

export function CampusGuide({ campus }: { campus?: Campus }) {
  const guide = campus?.access;
  return (
    <aside className={"panel " + styles.guide} aria-labelledby="campus-guide">
      <div className={styles.sectionHead}><Building2 aria-hidden="true" size={21} /><h2 id="campus-guide">Campus arrival</h2></div>
      {campus ? <>
        <section className={styles.block}>
          <h3>{campus.name}</h3>
          <p className={styles.address}><MapPin aria-hidden="true" size={16} />{campus.address}</p>
          <p className={styles.note}>Routes end at the published campus location. Check your class building for the final approach.</p>
          <div className={styles.links}><SourceLink href={campus.directions}>Official campus guide</SourceLink>
            <SourceLink href={CAMPUS_SOURCE}>Campus location record</SourceLink></div>
        </section>
        <section className={styles.block}>
          <div className={styles.subhead}><Accessibility aria-hidden="true" size={18} /><h3>Building access</h3></div>
          {guide ? <>
            <p className={styles.building}>{guide.building}</p>
            <dl className={styles.facts}>
              <dt>Entrance</dt><dd>{guide.entrance}</dd>
              <dt>Elevators</dt><dd>{guide.elevator ?? "Building-specific elevator details need confirmation."}</dd>
            </dl>
            <p className={styles.note}>Source checked <time dateTime={CAMPUS_CHECKED}>December 5, 2026</time>. Confirm operating status with the college.</p>
            <SourceLink href={guide.source}>{guide.publisher}</SourceLink>
          </> : <p>Entrance and elevator details for this campus need confirmation. Contact the college about your specific building.</p>}
        </section>
        <SessionChoice id={campus.id} />
      </> : <section className={styles.block}>
        <p>Choose your destination to see its street address, campus directions, and available building access details.</p>
        <SourceLink href={CUNY_MAP}>CUNY campus map</SourceLink>
      </section>}
      <section className={styles.block}>
        <div className={styles.subhead}><TrainFront size={18} aria-hidden="true" /><h3>Transit accessibility</h3></div>
        <p>Check elevators at your boarding, transfer, and arrival stations before you leave.</p>
        <div className={styles.links}>
          <SourceLink href={MTA_OUTAGES}>Live MTA elevator &amp; escalator status</SourceLink>
          <SourceLink href={MTA_PLANNER}>MTA trip planner</SourceLink>
        </div>
      </section>
    </aside>
  );
}
