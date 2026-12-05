"use client";

import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { useSearchParams } from "next/navigation";
import { PLAN_CHANGE } from "@/lib/cuny/saved";
import { MOBILITY_CHANGE_EVENT } from "@/lib/mobility/summary";
import { replaceFields } from "@/lib/finder/location";
import { checkSubjects } from "@/lib/finder/sections";
import { jobKey, type Reports, type SubjectJob, type SubjectReport } from "@/lib/finder/types";
import type { finderContext } from "@/lib/finder/rank";

const URL_CHANGE = "degreepath:finder-url";
export const LOCAL_CHANGE = PLAN_CHANGE;

function subscribeUrl(update: () => void) {
  window.addEventListener(URL_CHANGE, update);
  window.addEventListener("popstate", update);
  return () => {
    window.removeEventListener(URL_CHANGE, update);
    window.removeEventListener("popstate", update);
  };
}

export function useFinderUrl() {
  const next = useSearchParams();
  // Native form edits update immediately. Next also re-renders this hook on chat navigation.
  return useSyncExternalStore(subscribeUrl, () => window.location.search.slice(1), () => next.toString());
}

export function updateUrl(fields: Record<string, string>, push = false) {
  const url = new URL(window.location.href);
  url.search = replaceFields(url.searchParams, fields).toString();
  window.history[push ? "pushState" : "replaceState"](null, "", url);
  window.dispatchEvent(new Event(URL_CHANGE));
}

export function subscribeLocal(update: () => void) {
  const events = ["storage", "focus", "pageshow", LOCAL_CHANGE, MOBILITY_CHANGE_EVENT];
  for (const event of events) window.addEventListener(event, update);
  return () => { for (const event of events) window.removeEventListener(event, update); };
}

export function useStoredItem(key: string) {
  return useSyncExternalStore(subscribeLocal, () => {
    try { return window.localStorage.getItem(key); } catch { return "storage unavailable"; }
  }, () => null);
}

export async function readJson<T>(path: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(path, { cache: "no-store", signal });
  const body = await response.json();
  if (!response.ok) throw new Error(typeof body?.error === "string" ? body.error : "The official source is unavailable.");
  return body as T;
}

export function useSource<T>(path: string) {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<{ key: string; data?: T; error?: string }>();
  const key = JSON.stringify([path, attempt]);
  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    queueMicrotask(async () => {
      if (controller.signal.aborted) return;
      try {
        const data = await readJson<T>(path, controller.signal);
        if (!controller.signal.aborted) setState({ key, data });
      } catch (error) {
        if (!controller.signal.aborted) setState({ key, error: error instanceof Error ? error.message : "The source is unavailable." });
      }
    });
    return () => controller.abort();
  }, [path, key]);
  return { ...(state?.key === key ? state : {}), retry: () => setAttempt((count) => count + 1) };
}

export function useReports(jobs: SubjectJob[]) {
  const [reports, setReports] = useState<Reports>({});
  const completed = useRef<Reports>({});
  const [attempt, setAttempt] = useState(0);
  const signature = JSON.stringify(jobs);
  useEffect(() => {
    const controller = new AbortController();
    const pending = (JSON.parse(signature) as SubjectJob[]).filter((job) => !completed.current[jobKey(job)]);
    async function load(job: SubjectJob) {
      const key = jobKey(job);
      let report: SubjectReport;
      try {
        const path = `/api/cuny/sections?${new URLSearchParams({ ...job })}`;
        const result = await readJson<Omit<Extract<SubjectReport, { ok: true }>, "ok">>(path, controller.signal);
        if (!Array.isArray(result.sections) || !Number.isFinite(Date.parse(result.checkedAt)))
          throw new Error("The official section response is incomplete.");
        report = { ...result, ok: true };
      } catch {
        report = { ok: false };
      }
      if (controller.signal.aborted) return;
      completed.current[key] = report;
      setReports((current) => ({ ...current, [key]: report }));
    }
    void checkSubjects(pending, controller.signal, load);
    return () => controller.abort();
  }, [signature, attempt]);
  function retry() {
    const successful = Object.fromEntries(Object.entries(completed.current).filter(([, report]) => report?.ok));
    completed.current = successful;
    setReports(successful);
    setAttempt((count) => count + 1);
  }
  return { reports, retry };
}

export const emptyContext: ReturnType<typeof finderContext> = { course: "", results: [] };

export function useFinderContext(detail: ReturnType<typeof finderContext>, url: string) {
  useLayoutEffect(() => {
    const send = (value: typeof detail) => window.dispatchEvent(new CustomEvent("degreepath:finder", { detail: value }));
    const publish = () => {
      send(window.location.pathname === "/finder" && window.location.search.slice(1) === url ? detail : emptyContext);
    };
    publish();
    window.addEventListener("degreepath:request-context", publish);
    return () => {
      window.removeEventListener("degreepath:request-context", publish);
      send(emptyContext);
    };
  }, [detail, url]);
}
