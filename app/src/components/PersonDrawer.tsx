"use client";
import { useEffect } from "react";
import { ExternalLink, X } from "lucide-react";
import { useStore } from "@/lib/store";
import type { RankedPerson } from "@/lib/types";
import { EmailLabel, EmailProvenance, Initials, MATCH_LABEL, TINT, isStrong, matchType } from "./ui";

const ordinal = (n: number) => `${n}${["th", "st", "nd", "rd"][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10 < 4 ? n % 10 : 0]}`;

export function PersonDrawer({ rp, rank, onClose, onDraft }: { rp: RankedPerson; rank?: number; onClose: () => void; onDraft: () => void }) {
  const { pipeline, drafts } = useStore();
  const p = rp.person;
  const s = p.startup;
  const stage = pipeline[p.id]?.stage;
  const linkedin = `https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent(`${p.name} ${s.name}`)}`;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-ink/25" onClick={onClose}>
      <div role="dialog" aria-modal aria-label={p.name} className="h-full w-full max-w-[560px] overflow-y-auto border-l border-line bg-panel" onClick={(e) => e.stopPropagation()}>
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-line bg-panel/95 px-7 py-3 backdrop-blur">
          <span className="text-xs text-muted">{rank ? `Ranked ${ordinal(rank)} for you` : ""}</span>
          <button onClick={onClose} aria-label="Close" className="rounded-md p-1 text-muted hover:bg-wash hover:text-ink"><X size={18} /></button>
        </div>

        <div className="px-7 py-7">
          <div className="flex items-start gap-4">
            <Initials name={p.name} size={52} />
            <div className="min-w-0">
              <h2 className="font-serif text-[1.9rem] leading-tight">{p.name}</h2>
              <p className="mt-1 text-sm text-muted">{p.role} at <span className="text-ink">{s.name}</span>, {s.city}</p>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-2">
            <button className="btn-primary" onClick={onDraft}>{drafts[p.id] ? "Open draft" : "Draft email"}</button>
            <a className="btn-ghost" href={linkedin} target="_blank" rel="noreferrer">Find on LinkedIn <ExternalLink size={13} /></a>
            {stage && <span className="ml-1 text-xs text-muted">Status: {stage}</span>}
          </div>

          <section className="mt-9">
            <h3 className="title mb-3 text-[1.2rem]">What you share</h3>
            {rp.reasons.length ? (
              <table className="w-full text-sm">
                <tbody>
                  {rp.reasons.map((r) => (
                    <tr key={r.kind + r.label} className="border-t border-line">
                      <td className="py-2.5 pr-3">
                        <span className={`block border-l-2 pl-2.5 ${TINT[matchType(r.kind)].rule} ${isStrong(r) ? "text-ink" : "text-muted"}`}>
                          <span className={`mr-1.5 text-xs font-medium ${TINT[matchType(r.kind)].text}`}>{MATCH_LABEL[matchType(r.kind)]}</span>{r.detail}
                        </span>
                      </td>
                      <td className="w-12 py-2.5 text-right text-xs text-muted">+{r.weight}</td>
                    </tr>
                  ))}
                  <tr className="border-t border-ink/70"><td className="py-2.5 text-xs text-muted">Match score, used for ranking</td><td className="py-2.5 text-right font-medium">{rp.score}</td></tr>
                </tbody>
              </table>
            ) : <p className="text-sm text-muted">Nothing specific in common. The email will say why {s.name}&apos;s work interests you.</p>}
          </section>

          <section className="mt-9">
            <h3 className="title mb-3 text-[1.2rem]">Background</h3>
            <dl className="grid grid-cols-[110px_1fr] gap-x-4 gap-y-2.5 border-t border-line pt-3 text-sm">
              <dt className="text-muted">Studied at</dt><dd>{p.education.length ? p.education.join(", ") : <span className="text-muted">Not in our sources</span>}</dd>
              <dt className="text-muted">Now</dt><dd>{p.role}, {s.name}, since {s.founded}</dd>
              {p.previous.length > 0 && <><dt className="text-muted">Before</dt><dd>{p.previous.join(", ")}</dd></>}
            </dl>
          </section>

          <section className="mt-9">
            <h3 className="title mb-3 text-[1.2rem]">{s.name}</h3>
            <div className="border-t border-line pt-3 text-sm leading-relaxed">
              <p>{s.about}</p>
              <dl className="mt-4 grid grid-cols-[110px_1fr] gap-x-4 gap-y-2">
                <dt className="text-muted">Why it&apos;s here</dt><dd>{s.why}</dd>
                <dt className="text-muted">Website</dt><dd><a href={`https://${s.domain}`} target="_blank" rel="noreferrer" className="link">{s.domain}</a></dd>
                <dt className="text-muted">Sector</dt><dd>{s.sectors.join(", ")}</dd>
                <dt className="text-muted">Stage</dt><dd>{s.stage}, founded {s.founded}</dd>
                <dt className="text-muted">Sources</dt><dd>{s.sources.map((u, i) => <span key={u}>{i ? ", " : ""}<a href={u} target="_blank" rel="noreferrer" className="link">{new URL(u).hostname.replace(/^www\./, "")}</a></span>)}</dd>
              </dl>
            </div>
          </section>

          <section className="mt-9">
            <h3 className="title mb-3 text-[1.2rem]">Email address</h3>
            {p.email ? (
              <div className="border-t border-line pt-3">
                <p className="text-sm leading-relaxed text-muted">
                  {p.email.best.status === "published"
                    ? "This address was published by the founder or their company. It is listed first."
                    : p.email.best.status === "pattern_confirmed"
                      ? `A co-founder's published address shows how ${s.domain} builds addresses, so this one follows that pattern.`
                      : `${s.domain} receives mail through ${p.email.mxProvider}. No published address was found, so these are guesses from the patterns founders use most.`}
                </p>
                <ul className="mt-3 text-sm">
                  {p.email.candidates.slice(0, 5).map((c, i) => (
                    <li key={c.email} className="border-t border-line py-2.5">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className={i === 0 ? "font-medium text-ink" : "text-muted"}>{c.email}</span>
                        <EmailLabel c={c} />
                      </div>
                      {(i === 0 || c.status === "published" || c.status === "pattern_confirmed") && (
                        <p className="mt-1 text-xs leading-relaxed text-muted"><EmailProvenance c={c} domain={s.domain} /></p>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ) : <p className="border-t border-line pt-3 text-sm text-muted">No address could be guessed for this domain.</p>}
          </section>
        </div>
      </div>
    </div>
  );
}
