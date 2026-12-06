"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Profile, RankedPerson } from "@/lib/types";
import { schoolFamily } from "@/lib/normalize";

/**
 * The one-time moment after onboarding: the facts Kinship read appear on the letter sheet one by one,
 * and beside them the count of founders who share something rises to the real number, with a few real
 * names next to the fact that matched them. ~2.5 s, skippable with the button or any key. With reduced
 * motion it shows the final state for 1 s and moves on.
 */
const DURATION = 2500;
const HOLD = 450;
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

type Item = { kind: "College" | "Company" | "Interest"; label: string; names: string[]; more: number };

export function FindingSequence({ profile, ranked, onDone }: { profile: Profile; ranked: RankedPerson[]; onDone: () => void }) {
  const [elapsed, setElapsed] = useState(0);
  const done = useRef(false);
  const finish = useRef(onDone);
  finish.current = onDone;
  const end = () => { if (!done.current) { done.current = true; finish.current(); } };

  const matches = useMemo(() => ranked.filter((r) => r.score > 5), [ranked]);
  const items = useMemo<Item[]>(() => {
    const make = (kind: Item["kind"], label: string, hit: (r: RankedPerson) => boolean): Item => {
      const people = matches.filter(hit).map((r) => r.person.name);
      return { kind, label, names: people.slice(0, 3), more: Math.max(0, people.length - 3) };
    };
    const all = [
      ...profile.education.map((e) => make("College", e, (r) => r.reasons.some((x) => (x.kind === "school" && x.label === e) || (x.kind === "school_family" && x.label === schoolFamily(e))))),
      ...profile.companies.map((c) => make("Company", c, (r) => r.reasons.some((x) =>
        (x.kind === "company" && norm(x.label) === norm(c)) || (x.kind === "alumni" && norm(r.person.startup.name) === norm(c))))),
      ...profile.interests.map((i) => make("Interest", i, (r) => r.reasons.some((x) => x.kind === "sector" && x.label === i))),
    ];
    const withHits = all.filter((x) => x.names.length);
    return (withHits.length ? withHits : all).slice(0, 6);
  }, [profile, matches]);

  const ready = ranked.length > 0;

  useEffect(() => {
    const onKey = () => end();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // If ranking never arrives, don't hold the person hostage.
  useEffect(() => { const t = setTimeout(end, 6000); return () => clearTimeout(t); }, []);

  useEffect(() => {
    if (!ready) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setElapsed(DURATION);
      const t = setTimeout(end, 1000);
      return () => clearTimeout(t);
    }
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const e = now - start;
      setElapsed(Math.min(e, DURATION));
      if (e < DURATION + HOLD) raf = requestAnimationFrame(tick); else end();
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [ready]);

  const progress = elapsed / DURATION;
  const shown = ready ? Math.min(items.length, Math.floor(progress * items.length * 1.15) + 1) : 0;
  const eased = 1 - Math.pow(1 - Math.min(1, progress / 0.9), 3);
  const count = Math.round(matches.length * eased);
  const finished = ready && progress >= 1;

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="seq-title" className="fixed inset-0 z-50 overflow-y-auto bg-bg">
      <div className="mx-auto flex min-h-full max-w-[1100px] flex-col px-4 py-6 md:px-8">
        <div className="flex items-center justify-between">
          <span className="font-serif text-[1.45rem] leading-none">Kinship</span>
          <button type="button" autoFocus className="btn-quiet" onClick={end}>Skip</button>
        </div>

        <div className="grid flex-1 items-center gap-8 py-8 lg:grid-cols-[400px_1fr] lg:gap-10 lg:py-10">
          <div className="sheet order-2 px-7 py-7 lg:order-none">
            <h2 className="border-b border-line pb-3 font-serif text-[1.2rem]">What Kinship read</h2>
            <p className="mt-5 font-serif text-[1.15rem] leading-relaxed">&ldquo;I&apos;m {profile.name}, {profile.headline}.&rdquo;</p>
            <dl className="mt-5 space-y-3 text-sm">
              {items.map((it, i) => (
                <div key={it.kind + it.label} className={`grid grid-cols-[80px_1fr] gap-3 border-t border-line pt-3 transition-opacity duration-300 ${i < shown ? "opacity-100" : "opacity-0"}`}>
                  <dt className="text-muted">{it.kind}</dt><dd>{it.label}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="order-1 lg:order-none">
            <h1 id="seq-title" className="font-serif text-[2.2rem] leading-[1.1] md:text-[2.8rem]">
              {ready
                ? <><span className="tabular-nums" aria-hidden={!finished}>{count}</span> founders share something with you.</>
                : "Finding the founders you share something with."}
            </h1>
            <ul className="mt-5 space-y-2.5 text-[15px] lg:mt-7 lg:space-y-3">
              {items.map((it, i) => (
                <li key={it.kind + it.label} className={`transition-opacity duration-300 ${i < shown && it.names.length ? "opacity-100" : "opacity-0"}`}>
                  <span className="font-medium">{it.label}:</span>{" "}
                  <span className="text-muted">{it.names.join(", ")}{it.more ? ` and ${it.more} more` : ""}</span>
                </li>
              ))}
            </ul>
            <p className="sr-only" aria-live="polite">{finished ? `${matches.length} founders share something with you. Opening the list.` : ""}</p>
          </div>
        </div>
        <p className="pb-2 text-center text-xs text-muted">Press any key to skip.</p>
      </div>
    </div>
  );
}
