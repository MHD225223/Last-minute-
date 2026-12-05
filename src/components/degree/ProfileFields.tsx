import { useEffect, useRef, useState } from "react";
import { SlidersHorizontal } from "lucide-react";
import type { DegreeProfile } from "@/lib/degree/record";
import { loadDegreeDirectory, type DegreeDirectory } from "@/lib/degree/requests";

export function ProfileFields({ profile, onChange, directory, setDirectory }: {
  profile: DegreeProfile; onChange: (p: DegreeProfile) => void;
  directory: DegreeDirectory | null; setDirectory: (value: DegreeDirectory) => void;
}) {
  const [status, setStatus] = useState<"idle" | "loading" | "failed" | "ready">("idle");
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => { pending.current?.abort(); pending.current = null; }, []);

  async function load() {
    if (pending.current || directory) return;
    const controller = new AbortController();
    pending.current = controller;
    setStatus("loading");
    const timeout = window.setTimeout(() => controller.abort(), 12_000);
    try {
      const result = await loadDegreeDirectory(controller.signal);
      if (pending.current !== controller) return;
      setDirectory(result);
      setStatus("ready");
    } catch {
      if (pending.current === controller) setStatus("failed");
    } finally {
      window.clearTimeout(timeout);
      if (pending.current === controller) pending.current = null;
    }
  }

  return (
    <details className="panel degree-settings" onToggle={(e) => {
      if (e.currentTarget.open && status === "idle") void load();
    }}>
      <summary><SlidersHorizontal size={18} aria-hidden="true" /> Planning preferences <span className="muted">Optional</span></summary>
      <div className="degree-fields degree-profile-fields">
        <label>Home college
          <input list="degree-colleges" autoComplete="off" maxLength={100} value={profile.college}
            onChange={(e) => {
              const college = e.target.value;
              onChange({ ...profile, college, collegeId: "" });
            }} />
          <datalist id="degree-colleges">{directory?.colleges.map((c) => <option key={c.id} value={c.name} />)}</datalist>
        </label>
        <label>Major or program
          <input autoComplete="off" maxLength={100} value={profile.major} onChange={(e) => onChange({ ...profile, major: e.target.value })} />
        </label>
        <label>Starting term
          <input list="degree-terms" autoComplete="off" maxLength={70} value={profile.term}
            onChange={(e) => {
              const term = e.target.value;
              onChange({ ...profile, term, termId: "" });
            }} />
          <datalist id="degree-terms">{directory?.terms.map((t) => <option key={t.id} value={t.name} />)}</datalist>
        </label>
        <label>Desired credits per term
          <input type="number" min="0.01" max="99.99" step="0.01" value={profile.load ?? ""}
            onChange={(e) => onChange({ ...profile, load: e.target.value === "" ? null : e.target.valueAsNumber })} />
        </label>
      </div>
      <p className="muted" role="status">
        {status === "loading" ? "Loading official CUNY college and term choices…"
          : status === "failed" ? "The CUNY directory is unavailable. You can type a college and term or leave them blank."
          : "Choose a listed college and term to carry those filters into the course finder."}
        {status === "failed" && <> <button type="button" className="degree-text-button" onClick={() => void load()}>Retry directory</button></>}
      </p>
    </details>
  );
}
