"use client";
/**
 * Client-side state. The user's profile, drafts and pipeline live in their own browser
 * (localStorage; the CV PDF in IndexedDB), so there's no account, no server database and
 * nothing personal stored on our side. Export/import makes it portable.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { del, get, set } from "idb-keyval";
import type { Draft, PipelineEntry, Profile, RankedPerson, Stage } from "./types";

type State = {
  profile: Profile | null;
  ranked: RankedPerson[];
  drafts: Record<string, Draft>;
  pipeline: Record<string, PipelineEntry>;
  selected: string[];
  demo?: boolean; // true while the "See a demo" profile is loaded
};

/** Shape of data/demo.json (built by scripts/build-demo.ts). Dates are relative so the demo never goes stale. */
export type DemoData = {
  profile: Profile;
  drafts: Draft[];
  pipeline: { personId: string; history: { stage: Stage; daysAgo: number; note?: string }[] }[];
};

type Ctx = State & {
  ready: boolean;
  setProfile: (p: Profile) => Promise<void>;
  /** Save a profile from a new CV. "fresh" clears drafts, pipeline and selection; "keep" keeps the pipeline.
   * Either way, drafts written as a different sender are removed. The newly saved CV is kept. */
  adoptProfile: (p: Profile, mode: "fresh" | "keep") => void;
  /** Replace everything with the demo profile, its example drafts and pipeline. */
  loadDemo: (d: DemoData) => Promise<void>;
  saveDraft: (d: Draft) => void;
  setStage: (personId: string, stage: Stage, note?: string) => void;
  updateEntry: (personId: string, patch: Partial<PipelineEntry>) => void;
  setSelected: (ids: string[]) => void;
  reset: () => Promise<void>;
  saveCv: (file: Blob, name: string) => Promise<void>;
  getCv: () => Promise<{ name: string; base64: string } | null>;
};

const KEY = "kinship:v1";
const empty: State = { profile: null, ranked: [], drafts: {}, pipeline: {}, selected: [] };
const StoreCtx = createContext<Ctx | null>(null);

/** Who a draft introduces. Older drafts didn't record it, so read it from "I'm <name>," in the body. */
export const draftSender = (d: Draft) => d.senderName ?? d.body.match(/\bI'm ([^,.\n]+)[,.]/)?.[1]?.trim() ?? "";
const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

export const STAGE_ORDER: Stage[] = ["To contact", "Drafted", "Sent", "Replied", "Meeting booked", "Closed"];

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<State>(empty);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) setState({ ...empty, ...JSON.parse(raw) });
    } catch {}
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      // ranked is recomputed from the profile, no need to persist it
      const { ranked: _r, ...rest } = state;
      void _r;
      localStorage.setItem(KEY, JSON.stringify(rest));
    } catch {}
  }, [state, ready]);

  // Re-rank whenever the profile changes (ranking runs server-side against the startup DB).
  useEffect(() => {
    if (!ready || !state.profile) return;
    fetch("/api/rank", { method: "POST", body: JSON.stringify(state.profile) })
      .then((r) => r.json())
      .then((j) => setState((s) => ({ ...s, ranked: j.ranked })))
      .catch(() => {});
  }, [state.profile, ready]);

  const setProfile = useCallback(async (profile: Profile) => {
    setState((s) => ({ ...s, profile }));
  }, []);

  const adoptProfile = useCallback((profile: Profile, mode: "fresh" | "keep") => {
    setState((s) => {
      // A demo is never mixed with a real CV: a real onboarding always replaces it completely.
      if (mode === "fresh" || s.demo) return { ...s, profile, drafts: {}, pipeline: {}, selected: [], ranked: [], demo: false };
      const drafts = Object.fromEntries(Object.entries(s.drafts).filter(([, d]) => sameName(draftSender(d), profile.name)));
      // A pipeline card that only existed because of a removed draft goes with it.
      const pipeline = Object.fromEntries(Object.entries(s.pipeline).filter(([id, e]) => drafts[id] || e.stage !== "Drafted"));
      return { ...s, profile, drafts, pipeline, selected: [], ranked: [] };
    });
  }, []);

  const loadDemo = useCallback(async (d: DemoData) => {
    const day = 864e5;
    const at = (daysAgo: number) => new Date(Date.now() - daysAgo * day).toISOString();
    const pipeline: Record<string, PipelineEntry> = {};
    for (const e of d.pipeline) {
      const last = e.history[e.history.length - 1];
      const sent = [...e.history].reverse().find((h) => h.stage === "Sent");
      pipeline[e.personId] = {
        personId: e.personId,
        stage: last.stage,
        followUpOn: sent ? new Date(Date.now() - sent.daysAgo * day + 5 * day).toISOString().slice(0, 10) : undefined,
        history: e.history.map((h) => ({ stage: h.stage, at: at(h.daysAgo), note: h.note })),
      };
    }
    const drafts = Object.fromEntries(d.drafts.map((x) => [x.personId, { ...x, updatedAt: pipeline[x.personId]?.history[0]?.at ?? at(1) }]));
    setState({ ...empty, profile: d.profile, drafts, pipeline, demo: true });
    // The sample CV goes into IndexedDB too, so "attached" in the drafts is true.
    try { const blob = await (await fetch("/sample-cv.pdf")).blob(); await set("cv", { name: d.profile.cvFileName ?? "sample-cv.pdf", blob }); } catch {}
  }, []);

  const setStage = useCallback((personId: string, stage: Stage, note?: string) => {
    setState((s) => {
      const prev = s.pipeline[personId];
      if (prev?.stage === stage && !note) return s;
      const entry: PipelineEntry = {
        personId,
        stage,
        note: prev?.note,
        followUpOn: stage === "Sent" ? new Date(Date.now() + 5 * 864e5).toISOString().slice(0, 10) : prev?.followUpOn,
        history: [...(prev?.history ?? []), { stage, at: new Date().toISOString(), note }],
      };
      return { ...s, pipeline: { ...s.pipeline, [personId]: entry } };
    });
  }, []);

  const saveDraft = useCallback((d: Draft) => {
    setState((s) => {
      const cur = s.pipeline[d.personId];
      const pipeline = !cur || cur.stage === "To contact"
        ? { ...s.pipeline, [d.personId]: { personId: d.personId, stage: "Drafted" as Stage, history: [...(cur?.history ?? []), { stage: "Drafted" as Stage, at: new Date().toISOString() }] } }
        : s.pipeline;
      return { ...s, drafts: { ...s.drafts, [d.personId]: d }, pipeline };
    });
  }, []);

  const updateEntry = useCallback((personId: string, patch: Partial<PipelineEntry>) => {
    setState((s) => {
      const cur = s.pipeline[personId] ?? { personId, stage: "To contact" as Stage, history: [] };
      return { ...s, pipeline: { ...s.pipeline, [personId]: { ...cur, ...patch } } };
    });
  }, []);

  const setSelected = useCallback((selected: string[]) => setState((s) => ({ ...s, selected })), []);

  const reset = useCallback(async () => {
    setState(empty);
    try { localStorage.removeItem(KEY); await del("cv"); } catch {}
  }, []);

  const saveCv = useCallback(async (file: Blob, name: string) => {
    try { await set("cv", { name, blob: file }); } catch {}
  }, []);

  const getCv = useCallback(async () => {
    try {
      const v = (await get("cv")) as { name: string; blob: Blob } | undefined;
      if (!v) return null;
      const buf = new Uint8Array(await v.blob.arrayBuffer());
      let bin = "";
      for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
      return { name: v.name, base64: btoa(bin) };
    } catch { return null; }
  }, []);

  const value = useMemo<Ctx>(() => ({ ...state, ready, setProfile, adoptProfile, loadDemo, saveDraft, setStage, updateEntry, setSelected, reset, saveCv, getCv }),
    [state, ready, setProfile, adoptProfile, loadDemo, saveDraft, setStage, updateEntry, setSelected, reset, saveCv, getCv]);
  return <StoreCtx.Provider value={value}>{children}</StoreCtx.Provider>;
}

export function useStore() {
  const c = useContext(StoreCtx);
  if (!c) throw new Error("useStore outside StoreProvider");
  return c;
}

export const emptyProfile = (): Profile => ({
  name: "", email: "", headline: "", education: [], companies: [], skills: [], interests: [], cities: [],
  hometown: "", school: "", outside: "", goal: "",
});
