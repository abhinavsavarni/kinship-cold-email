"use client";
import { ExternalLink, GraduationCap, Briefcase, Mail, X, Sparkles, MapPin, Building2 } from "lucide-react";
import { useStore } from "@/lib/store";
import type { RankedPerson } from "@/lib/types";
import { Initials, ReasonChip } from "./ui";

export function PersonDrawer({ rp, rank, onClose, onDraft }: { rp: RankedPerson; rank?: number; onClose: () => void; onDraft: () => void }) {
  const { pipeline, drafts } = useStore();
  const p = rp.person;
  const s = p.startup;
  const stage = pipeline[p.id]?.stage ?? "To contact";
  const linkedin = `https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent(`${p.name} ${s.name}`)}`;

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-black/20" onClick={onClose}>
      <div className="h-full w-full max-w-xl overflow-y-auto bg-panel shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-line bg-panel/95 px-6 py-3 backdrop-blur">
          <span className="text-xs text-muted">{rank ? `#${rank} for you · ` : ""}score {rp.score}</span>
          <button onClick={onClose} aria-label="Close" className="rounded-md p-1 text-muted hover:bg-bg"><X size={18} /></button>
        </div>
        <div className="space-y-6 px-6 py-6">
          <div className="flex items-start gap-4">
            <Initials name={p.name} size={56} />
            <div className="min-w-0">
              <h2 className="text-xl font-semibold">{p.name}</h2>
              <p className="text-sm text-muted">{p.role} at <b className="text-ink">{s.name}</b></p>
              <p className="mt-1 flex items-center gap-1 text-xs text-muted"><MapPin size={12} /> {s.city}</p>
              <div className="mt-2 flex flex-wrap gap-1.5">{rp.reasons.map((r) => <ReasonChip key={r.kind + r.label} r={r} />)}</div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button className="btn-primary" onClick={onDraft}><Sparkles size={15} /> {drafts[p.id] ? "Open draft" : "Draft email"}</button>
            <a className="btn-ghost" href={linkedin} target="_blank" rel="noreferrer">Find on LinkedIn <ExternalLink size={13} /></a>
            <span className="chip self-center">Stage: {stage}</span>
          </div>

          <section className="rounded-xl bg-accent-soft/60 p-4">
            <h3 className="mb-2 text-sm font-semibold">Why you two</h3>
            {rp.reasons.length ? (
              <ul className="space-y-1.5 text-sm">
                {rp.reasons.map((r) => (
                  <li key={r.kind + r.label} className="flex justify-between gap-3"><span>{r.detail}</span><span className="shrink-0 text-xs text-muted">+{r.weight}</span></li>
                ))}
              </ul>
            ) : <p className="text-sm text-muted">No strong overlap. The email will lean on why you like {s.name}.</p>}
          </section>

          <section>
            <h3 className="mb-3 text-sm font-semibold">Background</h3>
            <div className="space-y-3 text-sm">
              <div className="flex gap-3"><GraduationCap size={16} className="mt-0.5 shrink-0 text-muted" />
                <div>{p.education.length ? p.education.join(" · ") : <span className="text-muted">Not in our database yet</span>}</div></div>
              <div className="flex gap-3"><Briefcase size={16} className="mt-0.5 shrink-0 text-muted" />
                <div><b>{p.role}, {s.name}</b> <span className="text-muted">({s.founded}–present)</span>
                  {p.previous.length > 0 && <div className="text-muted">Before: {p.previous.join(" · ")}</div>}</div></div>
            </div>
          </section>

          <section className="card p-4">
            <div className="flex items-center gap-2"><Building2 size={16} className="text-muted" /><h3 className="font-semibold">{s.name}</h3>
              <a href={`https://${s.domain}`} target="_blank" rel="noreferrer" className="text-xs text-accent hover:underline">{s.domain}</a></div>
            <p className="mt-2 text-sm">{s.about}</p>
            <p className="mt-2 text-sm text-muted"><b className="text-ink">Why it&apos;s on the list:</b> {s.why}</p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {s.sectors.map((x) => <span key={x} className="chip">{x}</span>)}
              <span className="chip">{s.stage}</span><span className="chip">Founded {s.founded}</span>
            </div>
            <div className="mt-3 text-xs text-muted">Sources: {s.sources.map((u, i) => <a key={u} href={u} target="_blank" rel="noreferrer" className="text-accent hover:underline">{i ? ", " : ""}{new URL(u).hostname}</a>)}</div>
          </section>

          <section className="card p-4">
            <div className="flex items-center gap-2"><Mail size={16} className="text-muted" /><h3 className="font-semibold">Email</h3></div>
            {p.email ? (
              <>
                <p className="mt-1 text-xs text-muted">
                  Domain mail: <b className="text-ink">{p.email.mxProvider}</b> ({p.email.mxHosts[0]}). Candidates ranked by pattern prior;
                  {p.email.best.status === "unverified" ? " SMTP check not run (port 25 blocked), so treat as a best guess." : ` SMTP: ${p.email.best.status}.`}
                </p>
                <table className="mt-3 w-full text-sm">
                  <tbody>
                    {p.email.candidates.slice(0, 5).map((c, i) => (
                      <tr key={c.email} className="border-t border-line">
                        <td className={`py-1.5 font-mono text-xs ${i === 0 ? "font-semibold" : ""}`}>{c.email}</td>
                        <td className="py-1.5 text-xs text-muted">{c.pattern}</td>
                        <td className="py-1.5 text-right text-xs">{Math.round(c.confidence * 100)}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </>
            ) : <p className="text-sm text-muted">No email candidates.</p>}
          </section>
        </div>
      </div>
    </div>
  );
}
