import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { Action, Language } from "@/lib/copilot/contracts";
import { actionHref, resolveDirectory, returnHref } from "@/lib/copilot/actions";
import { limitedJson } from "@/lib/copilot/http";
import { words } from "./words";

export function useAction(language: Language) {
  const router = useRouter();
  const [undo, setUndo] = useState<{ before: string; after: string; filters: boolean } | null>(null);
  const [issue, setIssue] = useState("");
  const [checking, setChecking] = useState(false);
  const [navigating, startNavigation] = useTransition();
  const request = useRef<AbortController | null>(null);
  const l = words(language);
  useEffect(() => () => request.current?.abort(), []);

  function navigate(path: string, replace = false) {
    if (window.location.pathname === "/finder" && path.split(/[?#]/, 1)[0] === "/finder") {
      window.history[replace ? "replaceState" : "pushState"](null, "", path);
      window.dispatchEvent(new Event("degreepath:finder-url"));
    } else {
      startNavigation(() => { if (replace) router.replace(path); else router.push(path); });
    }
  }

  async function apply(proposal: Action, close: () => void) {
    if (request.current) return;
    setIssue("");
    const controller = new AbortController();
    request.current = controller;
    setChecking(true);
    try {
      let action = proposal;
      if (proposal.kind === "filters" && (proposal.filters.college || proposal.filters.term)) {
        const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(12_000)]);
        const response = await fetch("/api/finder/directory", { cache: "no-store", signal });
        if (!response.ok) throw new Error();
        const filters = resolveDirectory(proposal.filters, await limitedJson(response.body, 65_536, signal));
        if (!filters) {
          setIssue(l("That college or term could not be matched to one published choice. Choose it in the course finder.",
            "No se encontró una única institución o período en el directorio. Elígelo en el buscador."));
          return;
        }
        action = { kind: "filters", filters };
      }
      if (controller.signal.aborted) return;
      const current = new URL(window.location.href);
      const before = returnHref(current);
      const after = actionHref(action, current);
      if (before === after) {
        setIssue(l("You’re already at this view.", "Ya estás en esta vista."));
        return;
      }
      navigate(after);
      setUndo({ before, after, filters: action.kind === "filters" });
      close();
    } catch {
      if (!controller.signal.aborted) setIssue(l("The finder directory is unavailable. Try again or select the filters in the finder.",
        "El directorio del buscador no está disponible. Inténtalo de nuevo o elige los filtros en el buscador."));
    } finally {
      if (request.current === controller) {
        request.current = null;
        setChecking(false);
      }
    }
  }

  function cancelCheck() {
    request.current?.abort();
    request.current = null;
    setChecking(false);
    setIssue("");
  }
  function revert() {
    if (!undo) return;
    if (returnHref(new URL(window.location.href)) === undo.after) navigate(undo.before, true);
    setUndo(null);
  }
  return { apply, checking, issue, cancelCheck, undo: navigating ? null : undo, revert, dismiss: () => setUndo(null) };
}
