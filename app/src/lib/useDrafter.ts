"use client";
import { useState } from "react";
import { useStore } from "./store";
import type { Draft } from "./types";

/** Drafts emails one at a time (a local 3B model handles one request at a time well). */
export function useDrafter() {
  const { profile, drafts, saveDraft } = useStore();
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);

  async function draftOne(personId: string, force = false): Promise<Draft | null> {
    if (!profile) return null;
    if (!force && drafts[personId]) return drafts[personId];
    const r = await fetch("/api/draft", { method: "POST", body: JSON.stringify({ profile, personId }) });
    if (!r.ok) return null;
    const { draft } = (await r.json()) as { draft: Draft };
    saveDraft(draft);
    return draft;
  }

  async function draftMany(ids: string[]) {
    setProgress({ done: 0, total: ids.length });
    for (let i = 0; i < ids.length; i++) {
      await draftOne(ids[i]);
      setProgress({ done: i + 1, total: ids.length });
    }
    setProgress(null);
  }

  return { draftOne, draftMany, progress };
}
