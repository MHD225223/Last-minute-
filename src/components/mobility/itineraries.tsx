import { useState, type ReactNode } from "react";
import { BusFront, Footprints, Route, TrainFront } from "lucide-react";
import { chooseMobilitySummary } from "@/lib/mobility/summary";
import { nyTime } from "@/lib/mobility/time";
import type { Itinerary, Leg, TripPlan } from "@/lib/mobility/types";
import { SourceLink } from "./campus-guide";
import styles from "./mobility.module.css";

function metric(meters: number | null) {
  return meters === null ? "Unknown" : meters.toLocaleString("en-US") + " m";
}

function stop(name: string | null) {
  if (name === "START") return "Starting point";
  if (name === "END") return "Campus location";
  return name ?? "Stop unreported";
}

function walkEstimate(leg: Leg) {
  if (leg.meters === null) return "Distance unknown";
  const distance = metric(Math.round(leg.meters));
  if (leg.walkDistanceSource === "steps") return distance + " estimated from walking steps";
  if (leg.walkDistanceSource === "geometry") return distance + " estimated along the mapped path";
  return distance;
}

function IncompleteWalk({ trip }: { trip: Itinerary }) {
  const walks = trip.legs.filter((leg) => leg.walking);
  if (!walks.length) return <p className={styles.note}>Transitous supplied no walking legs for this trip.</p>;
  const measured = walks.filter((leg) => leg.meters !== null).length;
  return <div className={styles.walkBreakdown}>
    <p>{trip.knownWalkingMeters !== null
      ? <>Walking subtotal of <strong>{metric(trip.knownWalkingMeters)}</strong> across {measured} of {walks.length} legs.</>
      : "Distance is unknown for every walking leg."}</p>
    <dl aria-label="Distance by walking leg">{walks.map((leg, i) => <div key={i}>
      <dt>{stop(leg.from)} to {stop(leg.to)}</dt><dd>{walkEstimate(leg)}</dd>
    </div>)}</dl>
  </div>;
}

function modeName(leg: Leg) {
  return leg.mode.toLowerCase().replaceAll("_", " ");
}

function LegRow({ leg }: { leg: Leg }) {
  const Icon = leg.walking ? Footprints : leg.mode === "BUS" ? BusFront : TrainFront;
  const title = leg.walking ? "Walk" : leg.line ?? modeName(leg);
  return <li className={styles.leg}>
    <span className={styles.legIcon}><Icon size={16} aria-hidden="true" /></span>
    <div>
      <strong>{title}</strong>{leg.headsign && <span> toward {leg.headsign}</span>}
      <p>{stop(leg.from)} → {stop(leg.to)}</p>
      <p className={styles.note}>
        {leg.start && leg.end ? nyTime(leg.start) + " – " + nyTime(leg.end) : "Leg times unreported"}
        {leg.walking ? " · " + walkEstimate(leg)
          : " · " + (leg.realtime === true ? "real-time prediction" : leg.realtime === false ? "scheduled" : "timing basis unknown")}
      </p>
      {!leg.walking && leg.agency && <p className={styles.note}>{leg.agency}</p>}
      {leg.intermediateStops.length > 0 && <details className={styles.stopList}>
        <summary>Intermediate stops</summary>
        <ol>{leg.intermediateStops.map((name, i) => <li key={i}>{name}</li>)}</ol>
      </details>}
    </div>
  </li>;
}

function RouteCard({ trip, onChoose, children }: { trip: Itinerary; onChoose: () => void; children?: ReactNode }) {
  const rides = trip.legs.filter((leg) => !leg.walking);
  return <article className={styles.routeCard}>
    <h3>{rides.map((leg) => leg.line ?? modeName(leg)).join(" → ")}</h3>
    <p className={styles.interval}>
      <time dateTime={trip.departure}>{nyTime(trip.departure, true)}</time>
      <span aria-hidden="true"> → </span><span className={styles.srOnly}> to </span>
      <time dateTime={trip.arrival}>{nyTime(trip.arrival, true)}</time>
    </p>
    <dl className={styles.metrics}>
      <div><dt>Trip time</dt><dd>{trip.minutes} min</dd></div>
      <div><dt>Total walking estimate</dt><dd>{metric(trip.walkingMeters)}</dd></div>
      <div><dt>Transfers</dt><dd>{trip.transfers ?? "Unknown"}</dd></div>
    </dl>
    {trip.walkingMeters === null && <IncompleteWalk trip={trip} />}
    <details className={styles.steps}>
      <summary>Stops and walking legs</summary>
      <ol className={styles.timeline}>{trip.legs.map((leg, i) => <LegRow key={i} leg={leg} />)}</ol>
    </details>
    <div className={styles.tripActions}>
      <button type="button" className="button secondary" onClick={onChoose}>Use for course comparisons</button>
      {children}
    </div>
  </article>;
}

function emptyMessage(plan: TripPlan) {
  if (plan.emptyReason === "cancelled-walk") {
    return "Transitous marked a walking connection as cancelled on every route it returned. This can happen when it cannot map the transfer. Check the connection with the MTA or try another time.";
  }
  if (plan.emptyReason === "cancelled") {
    return "Transitous reported a cancelled trip or connection on every route it returned. Check the route with the MTA or try another time.";
  }
  return plan.wheelchair
    ? "Transitous returned no matching route for the wheelchair profile and time. Check an accessible trip with the MTA."
    : "Transitous returned no matching transit itinerary for this time. Try another time or open the campus directions.";
}

export function Itineraries({ plan, collegeName, returnLink }: { plan: TripPlan; collegeName: string; returnLink?: ReactNode }) {
  const [message, setMessage] = useState("");
  const [chosenIndex, setChosenIndex] = useState<number | null>(null);
  function choose(trip: Itinerary, index: number) {
    const saved = chooseMobilitySummary(plan.collegeId, { ...trip, checkedAt: plan.checkedAt });
    if (saved) setChosenIndex(index);
    setMessage(saved ? "Selected the " + nyTime(trip.departure) + " departure for " + collegeName +
      ". Its commute estimate is available in this tab for 30 minutes from the provider check."
      : "This estimate could not be saved. Check that session storage is available and refresh the route if it has expired.");
  }
  return <section className={"panel " + styles.results} aria-labelledby="trip-results">
    {chosenIndex === null && returnLink}
    <div className={styles.sectionHead}><Route size={21} aria-hidden="true" />
      <h2 id="trip-results">Transit routes to {collegeName}</h2></div>
    <p className={styles.note}>{plan.arriveBy ? "Requested arrival by " : "Requested departure from "}
      <time dateTime={plan.requestedTime}>{nyTime(plan.requestedTime, true)}</time>.
      {" "}Transitous checked <time dateTime={plan.checkedAt}>{nyTime(plan.checkedAt, true)}</time>.</p>
    {plan.wheelchair && <p className={styles.profileNote}>
      Wheelchair routing was requested for walking legs and transfers. Station elevators, vehicle access, and the path to your classroom need confirmation.
    </p>}
    {plan.itineraries.length ? <>
      <p className={styles.note}>Times and walking distances are estimates. Course comparisons use a walking total only when every walking leg has a distance.</p>
      {plan.itineraries.map((trip, i) => <RouteCard key={i} trip={trip} onChoose={() => choose(trip, i)}>
        {chosenIndex === i && returnLink}
      </RouteCard>)}
    </> : <p className="notice">{emptyMessage(plan)}</p>}
    <p role="status" className={styles.feedback}>{message}</p>
    <div className={styles.attribution}>
      <SourceLink href="https://transitous.org/sources/">Transitous data sources</SourceLink>
      <SourceLink href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</SourceLink>
    </div>
  </section>;
}
