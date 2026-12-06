"use client";
import { X } from "lucide-react";
import { useState } from "react";
import type { EmailInfo, MatchReason } from "@/lib/types";

/** Page headline: a sentence that says where you stand, set in the serif. */
export function PageHeader({ title, sub, children }: { title: React.ReactNode; sub?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div className="max-w-3xl">
        <h1 className="display">{title}</h1>
        {sub && <p className="mt-2.5 max-w-2xl text-[15px] leading-relaxed text-muted">{sub}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}

/** Shared roots (school, company) are the real connections; sector, skill and city are context. */
export const STRONG: MatchReason["kind"][] = ["school", "company", "alumni"];
export const isStrong = (r: MatchReason) => STRONG.includes(r.kind);

/** The three match types and their tints. Ink blue stays reserved for actions and selection. */
export type MatchType = "college" | "company" | "interest";
export const matchType = (k: MatchReason["kind"]): MatchType =>
  k === "school" || k === "school_family" ? "college" : k === "company" || k === "alumni" ? "company" : "interest";
export const TINT: Record<MatchType, { chip: string; text: string; mark: string; rule: string; deco: string }> = {
  college: { chip: "bg-college-soft text-college", text: "text-college", mark: "bg-college-soft", rule: "border-college", deco: "decoration-college" },
  company: { chip: "bg-company-soft text-company", text: "text-company", mark: "bg-company-soft", rule: "border-company", deco: "decoration-company" },
  interest: { chip: "bg-interest-soft text-interest", text: "text-interest", mark: "bg-interest-soft", rule: "border-interest", deco: "decoration-interest" },
};
export const MATCH_LABEL: Record<MatchType, string> = { college: "College", company: "Company", interest: "Interest" };

/** Plain-words key for the tints. */
export function MatchKey() {
  return (
    <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
      <span>Colour shows what you share:</span>
      {(Object.keys(MATCH_LABEL) as MatchType[]).map((t) => (
        <span key={t} className={`rounded-[4px] px-1.5 py-0.5 ${TINT[t].chip}`}>{MATCH_LABEL[t]}</span>
      ))}
    </p>
  );
}

export function ReasonChip({ r }: { r: MatchReason }) {
  return (
    <span title={r.detail}
      className={`inline-flex items-center rounded-[4px] px-1.5 py-0.5 text-xs ${TINT[matchType(r.kind)].chip} ${isStrong(r) ? "font-medium" : ""}`}>
      {r.kind === "skill" ? `Fits your ${r.label}` : r.label}
    </span>
  );
}

export function Initials({ name, size = 36 }: { name: string; size?: number }) {
  const i = name.split(" ").map((w) => w[0]).slice(0, 2).join("");
  return (
    <span style={{ width: size, height: size, fontSize: size * 0.42 }} aria-hidden
      className="grid shrink-0 place-items-center rounded-full border border-line bg-panel font-serif text-ink">{i}</span>
  );
}

export function confidenceWords(c: number) {
  return c >= 0.5 ? "likely" : c >= 0.15 ? "possible" : "a long shot";
}

export function EmailBadge({ info }: { info: EmailInfo | null }) {
  if (!info) return <span className="text-xs text-muted">No email found</span>;
  const b = info.best;
  return (
    <span className="text-xs" title={`${b.status}, ${Math.round(b.confidence * 100)}% pattern confidence, mail on ${info.mxProvider}`}>
      <span className="text-ink">{b.email}</span>{" "}
      <span className={b.status === "valid" ? "text-good" : "text-muted"}>({b.status === "valid" ? "verified" : `${Math.round(b.confidence * 100)}%, ${confidenceWords(b.confidence)}`})</span>
    </span>
  );
}

export function TagInput({ value, onChange, placeholder, id }: { value: string[]; onChange: (v: string[]) => void; placeholder?: string; id?: string }) {
  const [draft, setDraft] = useState("");
  const add = () => {
    const v = draft.trim();
    if (v && !value.some((x) => x.toLowerCase() === v.toLowerCase())) onChange([...value, v]);
    setDraft("");
  };
  return (
    <div className="flex min-h-10 flex-wrap items-center gap-1.5 rounded-md border border-line bg-panel px-2 py-1.5 focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/15">
      {value.map((v) => (
        <span key={v} className="chip">
          {v}
          <button type="button" aria-label={`Remove ${v}`} onClick={() => onChange(value.filter((x) => x !== v))} className="text-muted hover:text-ink"><X size={12} /></button>
        </span>
      ))}
      <input id={id} value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={value.length ? "Add another" : placeholder}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === ",") { e.preventDefault(); add(); } if (e.key === "Backspace" && !draft && value.length) onChange(value.slice(0, -1)); }}
        onBlur={add} className="min-w-24 flex-1 bg-transparent px-1 text-sm outline-none placeholder:text-muted/70" />
    </div>
  );
}

export function Empty({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="grid place-items-center border-y border-line px-6 py-20 text-center">
      <div className="max-w-md">
        <p className="title">{title}</p>
        <div className="mt-3 text-sm leading-relaxed text-muted">{children}</div>
      </div>
    </div>
  );
}
