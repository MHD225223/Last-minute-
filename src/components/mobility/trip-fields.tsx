import { useEffect, useRef } from "react";
import { BriefcaseBusiness, Building2, House } from "lucide-react";
import { campuses } from "@/lib/mobility/campuses";
import type { AddressMatch, Timing } from "@/lib/mobility/types";
import styles from "./mobility.module.css";

export type OriginKind = "home" | "work" | "campus";
const kinds = [
  { id: "home", label: "Home", icon: House },
  { id: "work", label: "Work", icon: BriefcaseBusiness },
  { id: "campus", label: "Campus", icon: Building2 },
] as const;

export function CampusSelect({ id, label, value, onChange }: {
  id: string; label: string; value: string; onChange: (id: string) => void;
}) {
  return (
    <label className={styles.field} htmlFor={id}>
      {label}
      <select id={id} required value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">Choose a campus</option>
        {campuses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select>
    </label>
  );
}

export function OriginPicker({ value, onChange }: { value: OriginKind; onChange: (value: OriginKind) => void }) {
  return (
    <fieldset className={styles.fieldset}>
      <legend>Starting point</legend>
      <div className={styles.segments}>
        {kinds.map(({ id, label, icon: Icon }) => (
          <label key={id}>
            <input type="radio" name="origin-kind" value={id} checked={value === id} onChange={() => onChange(id)} />
            <span><Icon size={16} aria-hidden="true" />{label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function MatchedAddresses({ matches, value, onChange }: {
  matches: AddressMatch[]; value: number | null; onChange: (index: number) => void;
}) {
  const first = useRef<HTMLInputElement>(null);
  useEffect(() => { if (matches.length) first.current?.focus(); }, [matches]);
  if (!matches.length) return null;
  return (
    <fieldset className={styles.matches}>
      <legend>Confirm your starting address</legend>
      {matches.map((match, index) => (
        <label className={styles.check} key={[match.lat, match.lon].join(",")}>
          <input ref={index === 0 ? first : undefined} type="radio" name="address-match" required
            checked={value === index} onChange={() => onChange(index)} />
          <span>{match.label}</span>
        </label>
      ))}
    </fieldset>
  );
}

export function TimingFields({ kind, local, buffer, setKind, setLocal, setBuffer }: {
  kind: Timing["kind"]; local: string; buffer: string; setKind: (kind: Timing["kind"]) => void;
  setLocal: (value: string) => void; setBuffer: (value: string) => void;
}) {
  return (
    <div className={styles.times}>
      <label className={styles.field} htmlFor="travel-when">Travel time
        <select id="travel-when" value={kind} onChange={(e) => setKind(e.target.value as Timing["kind"])}>
          <option value="now">Leave now</option>
          <option value="depart">Depart at a set time</option>
          <option value="arrive">Arrive before class</option>
        </select>
      </label>
      {kind !== "now" && (
        <label className={styles.field} htmlFor="travel-time">
          {kind === "depart" ? "Departure" : "Class starts"} (New York time)
          <input id="travel-time" type="datetime-local" value={local} required onChange={(e) => setLocal(e.target.value)} />
        </label>
      )}
      {kind === "arrive" && (
        <label className={styles.field} htmlFor="arrival-buffer">Minutes to reach your classroom
          <input id="arrival-buffer" type="number" min="0" max="120" step="1" required value={buffer}
            onChange={(e) => setBuffer(e.target.value)} />
        </label>
      )}
    </div>
  );
}
