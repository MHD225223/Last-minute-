"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Route } from "lucide-react";
import { getCampus, MTA_PLANNER } from "@/lib/mobility/campuses";
import type { AddressMatch, MobilityRequest, MobilityResponse, Timing, TripPlan } from "@/lib/mobility/types";
import { CampusGuide, SourceLink } from "./campus-guide";
import { Itineraries } from "./itineraries";
import { CampusSelect, MatchedAddresses, OriginPicker, TimingFields, type OriginKind } from "./trip-fields";
import styles from "./mobility.module.css";

interface Props { initialCollege: string; unknownCollege: boolean; routingAvailable: boolean; returnHref?: string | null }

export function MobilityPlanner({ initialCollege, unknownCollege, routingAvailable, returnHref }: Props) {
  const [collegeId, setCollegeId] = useState(initialCollege);
  const [kind, setKind] = useState<OriginKind>("home");
  const [address, setAddress] = useState("");
  const [originCollege, setOriginCollege] = useState("");
  const [matches, setMatches] = useState<AddressMatch[]>([]);
  const [match, setMatch] = useState<number | null>(null);
  const [when, setWhen] = useState<Timing["kind"]>("now");
  const [local, setLocal] = useState("");
  const [buffer, setBuffer] = useState("0");
  const [wheelchair, setWheelchair] = useState(false);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [problem, setProblem] = useState("");
  const [plan, setPlan] = useState<TripPlan | null>(null);
  const request = useRef<AbortController | null>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  const campus = getCampus(collegeId);
  const findAddress = kind !== "campus" && !matches.length;
  const returnLink = returnHref && <Link href={returnHref} prefetch={false} className={styles.returnLink}>
    <ArrowLeft size={16} aria-hidden="true" />Return to my course search
  </Link>;
  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => { if (plan) resultRef.current?.focus(); }, [plan]);

  function resetTrip() {
    request.current?.abort();
    setBusy(false); setPlan(null); setNotice(""); setProblem("");
  }

  function clearMatches() { setMatches([]); setMatch(null); }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!consent || !routingAvailable || !campus || busy) return;
    const selected = match === null ? undefined : matches[match];
    const timing: Timing = when === "now" ? { kind: "now" } : when === "arrive"
      ? { kind: "arrive", localTime: local, bufferMinutes: Number(buffer) } : { kind: "depart", localTime: local };
    let body: MobilityRequest;
    if (findAddress) {
      body = { action: "addresses", address, consent: true };
    } else {
      if (kind !== "campus" && !selected) { setProblem("Confirm the matching address before routing."); return; }
      const origin = selected && kind !== "campus"
        ? { kind: "address" as const, point: { lat: selected.lat, lon: selected.lon } }
        : { kind: "campus" as const, collegeId: originCollege };
      body = { action: "plan", consent: true, origin, collegeId, wheelchair, timing };
    }
    resetTrip();
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    try {
      const res = await fetch("/api/mobility", {
        method: "POST", headers: { "Content-Type": "application/json" }, cache: "no-store",
        referrerPolicy: "same-origin", body: JSON.stringify(body), signal: controller.signal,
      });
      const data: MobilityResponse = await res.json();
      if (controller.signal.aborted) return;
      if (data.kind === "error") { setProblem(data.message); return; }
      if (!res.ok) throw new Error("Request failed");
      if (data.kind === "addresses" && body.action === "addresses") {
        setMatches(data.matches); setMatch(null);
        setNotice(data.matches.length ? "Choose the matching address, then find transit routes."
          : "NYC GeoSearch found no address matches. Include a street number and borough, or use the MTA trip planner.");
      } else if (data.kind === "plan" && data.collegeId === collegeId) {
        setPlan(data);
      } else throw new Error("Unexpected response");
    } catch {
      if (!controller.signal.aborted) setProblem("The planner could not connect. Retry or use the official directions.");
    } finally {
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  return <div className={styles.workspace}>
    <div className={styles.primary}>
      <section className={"panel " + styles.formPanel} aria-labelledby="plan-trip">
        {!plan && returnLink}
        <div className={styles.sectionHead}><Route size={22} aria-hidden="true" /><h2 id="plan-trip">Plan a trip</h2></div>
        {unknownCollege && !campus && <p className="notice">The linked college has no matching campus location. Choose a destination or open the CUNY campus map.</p>}
        <form autoComplete="off" onSubmit={submit} onChangeCapture={resetTrip} className={styles.form}>
          {routingAvailable && <>
            <OriginPicker value={kind} onChange={(value) => {
              setKind(value); setAddress(""); clearMatches(); setConsent(false);
            }} />
            {kind === "campus" ? <CampusSelect id="origin-campus" label="Starting campus" value={originCollege} onChange={setOriginCollege} />
              : <>
                <label className={styles.field} htmlFor="travel-address">{kind === "home" ? "Home" : "Work"} starting address
                  <input id="travel-address" type="text" autoComplete="off" required minLength={4} maxLength={160}
                    value={address} onChange={(e) => { setAddress(e.target.value); clearMatches(); }}
                    placeholder="Street number, street, and borough" aria-describedby="address-help" />
                </label>
                <p id="address-help" className={styles.fieldHelp}>Use a nearby NYC street address if you prefer. Omit apartment and unit numbers.</p>
                <MatchedAddresses matches={matches} value={match} onChange={setMatch} />
              </>}
          </>}
          <CampusSelect id="destination-campus" label="Destination campus" value={collegeId} onChange={setCollegeId} />
          {routingAvailable ? <>
            <TimingFields kind={when} local={local} buffer={buffer} setKind={setWhen} setLocal={setLocal} setBuffer={setBuffer} />
            <label className={styles.check}><input type="checkbox" checked={wheelchair} onChange={(e) => setWheelchair(e.target.checked)} />
              <span>Use wheelchair routing for walking legs and transfers</span></label>
            <div className={styles.consent}>
              <label className={styles.check}><input type="checkbox" required checked={consent}
                onChange={(e) => { setConsent(e.target.checked); if (!e.target.checked) clearMatches(); }} />
                <span>{kind === "campus" ? "Share the two campus locations, travel time, and walking preference with Transitous."
                  : "Send my address to NYC GeoSearch, then share its selected location, destination, travel time, and walking preference with Transitous."}</span>
              </label>
              <p className={styles.note}>This app keeps your address out of storage. Transitous keeps request logs for up to two days.{" "}
                <a href="https://transitous.org/privacy/" target="_blank" rel="noreferrer">Transitous privacy policy</a></p>
            </div>
            <button type="submit" className={"button " + styles.submit} disabled={busy}>
              {busy ? "Checking…" : findAddress ? "Find my address" : "Find transit routes"}<ArrowRight size={17} aria-hidden="true" />
            </button>
          </> : <div className="notice">In-app routing is unavailable here. Choose a campus and open transit directions to set your starting point and travel time.</div>}
        </form>
        <p role="status" className={styles.feedback}>{busy ? findAddress ? "Looking up your address…" : "Looking up transit routes…" : notice}</p>
        {problem && <p role="alert" className="notice warning">{problem}</p>}
        <div className={styles.external}>
          <p>For trips outside NYC or gaps in service, enter your starting point and time directly in a trip planner.</p>
          <div className={styles.links}><SourceLink href={MTA_PLANNER}>Plan with the MTA</SourceLink>
            {campus && <SourceLink href={"https://www.google.com/maps/dir/?" + new URLSearchParams({
              api: "1", destination: campus.address + ", NY", travelmode: "transit",
            })}>Google Maps transit directions</SourceLink>}</div>
        </div>
      </section>
      {plan && campus && <div ref={resultRef} tabIndex={-1} aria-label="Transit route results" className={styles.resultFocus}>
        <Itineraries plan={plan} collegeName={campus.name} returnLink={returnLink} /></div>}
    </div>
    <CampusGuide campus={campus} />
  </div>;
}
