"use client";
import { X } from "lucide-react";
import { useState } from "react";
import type { EmailInfo, MatchReason } from "@/lib/types";

export function PageHeader({ title, sub, children }: { title: string; sub?: string; children?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {sub && <p className="mt-1 text-sm text-muted">{sub}</p>}
      </div>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

const KIND_STYLE: Record<MatchReason["kind"], string> = {
  school: "bg-indigo-50 text-indigo-700 border-indigo-200",
  school_family: "bg-indigo-50/60 text-indigo-600 border-indigo-100",
  company: "bg-emerald-50 text-emerald-700 border-emerald-200",
  alumni: "bg-emerald-50 text-emerald-700 border-emerald-200",
  sector: "bg-amber-50 text-amber-800 border-amber-200",
  skill: "bg-sky-50 text-sky-700 border-sky-200",
  city: "bg-stone-100 text-stone-700 border-stone-200",
};

export function ReasonChip({ r }: { r: MatchReason }) {
  return <span title={r.detail} className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${KIND_STYLE[r.kind]}`}>{r.label}</span>;
}

export function Initials({ name, size = 36 }: { name: string; size?: number }) {
  const i = name.split(" ").map((w) => w[0]).slice(0, 2).join("");
  const hue = [...name].reduce((a, c) => a + c.charCodeAt(0), 0) % 360;
  return (
    <span style={{ width: size, height: size, background: `hsl(${hue} 60% 92%)`, color: `hsl(${hue} 45% 32%)`, fontSize: size * 0.38 }}
      className="grid shrink-0 place-items-center rounded-full font-semibold">{i}</span>
  );
}

export function EmailBadge({ info }: { info: EmailInfo | null }) {
  if (!info) return <span className="text-xs text-muted">no email</span>;
  const b = info.best;
  const color = b.status === "valid" ? "text-good" : b.confidence >= 0.5 ? "text-ink" : "text-warn";
  return (
    <span className={`font-mono text-xs ${color}`} title={`${b.status}, ${Math.round(b.confidence * 100)}% pattern confidence, MX: ${info.mxProvider}`}>
      {b.email} <span className="text-muted">· {Math.round(b.confidence * 100)}%</span>
    </span>
  );
}

export function TagInput({ value, onChange, placeholder }: { value: string[]; onChange: (v: string[]) => void; placeholder?: string }) {
  const [draft, setDraft] = useState("");
  const add = () => {
    const v = draft.trim();
    if (v && !value.some((x) => x.toLowerCase() === v.toLowerCase())) onChange([...value, v]);
    setDraft("");
  };
  return (
    <div className="flex min-h-10 flex-wrap items-center gap-1.5 rounded-lg border border-line bg-panel px-2 py-1.5 focus-within:border-accent">
      {value.map((v) => (
        <span key={v} className="chip">
          {v}
          <button type="button" aria-label={`Remove ${v}`} onClick={() => onChange(value.filter((x) => x !== v))} className="text-muted hover:text-ink"><X size={12} /></button>
        </span>
      ))}
      <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={value.length ? "" : placeholder}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === ",") { e.preventDefault(); add(); } if (e.key === "Backspace" && !draft && value.length) onChange(value.slice(0, -1)); }}
        onBlur={add} className="min-w-24 flex-1 bg-transparent px-1 text-sm outline-none" />
    </div>
  );
}

export function Empty({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="card grid place-items-center px-6 py-16 text-center">
      <div>
        <p className="font-medium">{title}</p>
        <div className="mt-2 text-sm text-muted">{children}</div>
      </div>
    </div>
  );
}
