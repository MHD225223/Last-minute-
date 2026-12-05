"use client";

import { useMemo, useState, useSyncExternalStore, type FormEvent } from "react";
import Link from "next/link";
import { demoProvider } from "@/lib/data/provider";

const storageKey = "pathpilot-demo-profile-v1";
const { catalog } = demoProvider;

interface Profile {
  college: string;
  program: string;
  catalogYear: string;
  term: string;
  credits: number;
  delivery: string;
  deliveryRequired: boolean;
  timeOfDay: string;
  timeRequired: boolean;
  maxTravel: string;
  fewerTransfers: boolean;
  stepFree: boolean;
  stepFreeRequired: boolean;
  area: string;
}

const defaults: Profile = {
  college: "col-home",
  program: "Demo Computing Foundations",
  catalogYear: "2026",
  term: "2027-spring",
  credits: 9,
  delivery: "any",
  deliveryRequired: false,
  timeOfDay: "any",
  timeRequired: false,
  maxTravel: "",
  fewerTransfers: false,
  stepFree: false,
  stepFreeRequired: false,
  area: "",
};

const deliveryValues = ["any", "in-person", "hybrid", "online-scheduled", "online-async"];
const timeValues = ["any", "daytime", "evening"];

/** Accepts only known fields with the right type; anything else falls back to defaults. */
function sanitize(raw: unknown): Profile | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const input = raw as Record<string, unknown>;
  const out: Record<string, unknown> = { ...defaults };
  for (const key of Object.keys(defaults) as (keyof Profile)[]) {
    if (typeof input[key] === typeof defaults[key]) out[key] = input[key];
  }
  const profile = out as unknown as Profile;
  if (!catalog.colleges.some((c) => c.id === profile.college)) profile.college = defaults.college;
  if (!catalog.terms.some((t) => t.id === profile.term)) profile.term = defaults.term;
  if (!deliveryValues.includes(profile.delivery)) profile.delivery = defaults.delivery;
  if (!timeValues.includes(profile.timeOfDay)) profile.timeOfDay = defaults.timeOfDay;
  if (!Number.isInteger(profile.credits) || profile.credits < 3 || profile.credits > 18) {
    profile.credits = defaults.credits;
  }
  return profile;
}

const noopSubscribe = () => () => {};

function readSavedRaw(): string | null {
  try {
    return localStorage.getItem(storageKey);
  } catch {
    return null;
  }
}

function parseSaved(raw: string | null): Profile | null {
  if (!raw) return null;
  try {
    return sanitize(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function ProfileForm() {
  // The server render and hydration see `null`, so the first paint matches the
  // server HTML. The browser then reads its saved profile and remounts the editor.
  const raw = useSyncExternalStore(noopSubscribe, readSavedRaw, () => null);
  const saved = useMemo(() => parseSaved(raw), [raw]);
  return (
    <ProfileEditor
      key={saved ? "saved" : "new"}
      initial={saved ?? defaults}
      wasLoaded={saved !== null}
    />
  );
}

function ProfileEditor({ initial, wasLoaded }: { initial: Profile; wasLoaded: boolean }) {
  const [profile, setProfile] = useState<Profile>(initial);
  const [message, setMessage] = useState(
    wasLoaded ? "Loaded the profile saved on this browser." : "",
  );
  const [error, setError] = useState("");

  function set<K extends keyof Profile>(key: K, value: Profile[K]) {
    setProfile((p) => ({ ...p, [key]: value }));
    setMessage("");
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!Number.isInteger(profile.credits) || profile.credits < 3 || profile.credits > 18) {
      setError("Enter a credit load between 3 and 18.");
      return;
    }
    setError("");
    try {
      localStorage.setItem(storageKey, JSON.stringify(profile));
      setMessage("Saved on this browser only. Nothing was sent to a server.");
    } catch {
      setError("This browser could not save the profile.");
    }
  }

  function reset() {
    try {
      localStorage.removeItem(storageKey);
    } catch {
      /* ignore */
    }
    setProfile(defaults);
    setError("");
    setMessage("Profile cleared from this browser.");
  }

  return (
    <main id="main" className="container">
      <p className="eyebrow">MY PROFILE · DEMO DATA</p>
      <h1>Tell us what a good semester looks like.</h1>
      <p className="intro">
        No account needed. Mark a preference as required to treat it as a hard
        limit. Optional preferences only change the order of results.
      </p>
      <p className="notice">
        The prototype does not yet apply these settings to Course Search or My
        semester. Those screens have their own filters for now. Travel and
        accessibility records do not exist yet, so options that depend on them
        will show as needing confirmation.
      </p>

      <form onSubmit={submit} className="profile-form" noValidate>
        <fieldset>
          <legend>Academic basics</legend>
          <div className="form-grid">
            <label>
              Home college
              <select value={profile.college} onChange={(e) => set("college", e.target.value)}>
                {catalog.colleges.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Program
              <input value={profile.program} onChange={(e) => set("program", e.target.value)} />
            </label>
            <label>
              Catalog year
              <input value={profile.catalogYear} onChange={(e) => set("catalogYear", e.target.value)} inputMode="numeric" />
            </label>
            <label>
              Target semester
              <select value={profile.term} onChange={(e) => set("term", e.target.value)}>
                {catalog.terms.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Desired credits
              <input
                type="number"
                min={3}
                max={18}
                value={profile.credits}
                aria-invalid={!!error}
                aria-describedby={error ? "profile-error" : undefined}
                onChange={(e) => set("credits", Number(e.target.value))}
              />
            </label>
          </div>
        </fieldset>

        <fieldset>
          <legend>Class preferences</legend>
          <div className="form-grid">
            <div className="pref">
              <label>
                Delivery format
                <select value={profile.delivery} onChange={(e) => set("delivery", e.target.value)}>
                  <option value="any">Any format</option>
                  <option value="in-person">In person</option>
                  <option value="hybrid">Hybrid</option>
                  <option value="online-scheduled">Scheduled online</option>
                  <option value="online-async">Asynchronous online</option>
                </select>
              </label>
              <label className="checkbox-label">
                <input type="checkbox" checked={profile.deliveryRequired} onChange={(e) => set("deliveryRequired", e.target.checked)} />
                Required, not just preferred
              </label>
            </div>
            <div className="pref">
              <label>
                Time of day
                <select value={profile.timeOfDay} onChange={(e) => set("timeOfDay", e.target.value)}>
                  <option value="any">No preference</option>
                  <option value="daytime">Daytime (before 17:00)</option>
                  <option value="evening">Evening (17:00 onward)</option>
                </select>
              </label>
              <label className="checkbox-label">
                <input type="checkbox" checked={profile.timeRequired} onChange={(e) => set("timeRequired", e.target.checked)} />
                Required, not just preferred
              </label>
            </div>
          </div>
          <p className="muted">
            To block work hours or existing classes, use the &ldquo;Make it fit
            your week&rdquo; controls on{" "}
            <Link href="/search">Course search</Link>.
          </p>
        </fieldset>

        <fieldset>
          <legend>Travel and access</legend>
          <div className="form-grid">
            <label>
              Nearby station or neighborhood (optional)
              <input value={profile.area} onChange={(e) => set("area", e.target.value)} placeholder="No home address needed" />
            </label>
            <label>
              Maximum travel time, minutes (optional)
              <input type="number" min={0} value={profile.maxTravel} onChange={(e) => set("maxTravel", e.target.value)} />
            </label>
          </div>
          <label className="checkbox-label">
            <input type="checkbox" checked={profile.fewerTransfers} onChange={(e) => set("fewerTransfers", e.target.checked)} />
            Prefer fewer transfers
          </label>
          <label className="checkbox-label">
            <input type="checkbox" checked={profile.stepFree} onChange={(e) => set("stepFree", e.target.checked)} />
            I need step-free access
          </label>
          {profile.stepFree && (
            <label className="checkbox-label">
              <input type="checkbox" checked={profile.stepFreeRequired} onChange={(e) => set("stepFreeRequired", e.target.checked)} />
              Treat as required. Options without confirmed access appear under &ldquo;Needs confirmation.&rdquo;
            </label>
          )}
        </fieldset>

        {error && (
          <p id="profile-error" role="alert" className="warning">
            {error}
          </p>
        )}
        <p role="status" aria-live="polite">
          {message}
        </p>
        <div className="toolbar">
          <button type="submit">Save profile</button>
          <button type="button" className="secondary" onClick={reset}>
            Clear saved profile
          </button>
        </div>
      </form>
    </main>
  );
}
