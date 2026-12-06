"use client";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { ArrowRight, FileText, Loader2, Sparkles, Upload, Check } from "lucide-react";
import { emptyProfile, useStore } from "@/lib/store";
import { TagInput } from "@/components/ui";
import type { Profile } from "@/lib/types";

type Step = 0 | 1 | 2;

export default function Onboarding() {
  const router = useRouter();
  const { setProfile, saveCv, profile: existing } = useStore();
  const [step, setStep] = useState<Step>(0);
  const [p, setP] = useState<Profile>(existing ?? emptyProfile());
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [usedLlm, setUsedLlm] = useState<boolean | null>(null);
  const [paste, setPaste] = useState(false);
  const [text, setText] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);

  const up = (patch: Partial<Profile>) => setP((x) => ({ ...x, ...patch }));

  async function parse(file?: File, raw?: string) {
    setBusy(true); setErr("");
    try {
      const fd = new FormData();
      if (file) fd.append("file", file);
      if (raw) fd.append("text", raw);
      const r = await fetch("/api/parse-cv", { method: "POST", body: fd });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error ?? "Couldn't read the CV");
      if (file) await saveCv(file, file.name);
      setP((x) => ({ ...x, ...j.facts, cvFileName: file?.name }));
      setUsedLlm(j.usedLlm);
      setStep(1);
    } catch (e) {
      setErr((e as Error).message);
    } finally { setBusy(false); }
  }

  async function useSample() {
    const blob = await (await fetch("/sample-cv.pdf")).blob();
    await parse(new File([blob], "Arjun_Mehta_Sample_CV.pdf", { type: "application/pdf" }));
    setP((x) => ({ ...x, hometown: x.hometown || "New Delhi", school: x.school || "Delhi Public School, R.K. Puram", outside: x.outside || "Playing cricket, building side projects for farmers", goal: x.goal || "Software engineering roles at AI or fintech startups" }));
  }

  async function finish() {
    await setProfile(p);
    router.push("/people");
  }

  const facts: [string, string[]][] = [
    ["Education", p.education], ["Experience", p.companies], ["Skills", p.skills], ["Interests", p.interests], ["Cities", p.cities],
  ];

  return (
    <div className="min-h-screen bg-bg">
      <header className="flex items-center gap-2 px-6 py-5 text-lg font-semibold tracking-tight">
        <span className="grid h-7 w-7 place-items-center rounded-lg bg-accent text-white"><Sparkles size={15} /></span> Kinship
        <span className="ml-3 hidden text-sm font-normal text-muted sm:inline">Warm cold emails to Indian startup founders</span>
      </header>
      <div className="mx-auto grid max-w-6xl gap-6 px-4 pb-16 lg:grid-cols-[1fr_340px]">
        <section className="card p-6 md:p-10">
          <ol className="mb-8 flex gap-2 text-xs">
            {["Your CV", "A few questions", "Check the facts"].map((s, i) => (
              <li key={s} className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 ${i === step ? "bg-accent-soft font-medium text-accent" : i < step ? "text-good" : "text-muted"}`}>
                {i < step ? <Check size={12} /> : <span>{i + 1}</span>} {s}
              </li>
            ))}
          </ol>

          {step === 0 && (
            <div>
              <h1 className="text-3xl font-semibold tracking-tight">Hey, start with your CV.</h1>
              <p className="mt-2 max-w-lg text-muted">We read it to find what you share with founders: colleges, past companies, skills and the sectors you care about. Your CV stays in your browser.</p>
              {!paste ? (
                <div
                  onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
                  onDragLeave={() => setDrag(false)}
                  onDrop={(e) => { e.preventDefault(); setDrag(false); const f = e.dataTransfer.files[0]; if (f) parse(f); }}
                  className={`mt-8 grid place-items-center rounded-xl border-2 border-dashed px-6 py-14 text-center transition ${drag ? "border-accent bg-accent-soft" : "border-line"}`}>
                  {busy ? (
                    <div className="flex items-center gap-2 text-muted"><Loader2 className="animate-spin" size={18} /> Reading your CV…</div>
                  ) : (
                    <>
                      <Upload className="text-muted" />
                      <p className="mt-3 font-medium">Drag and drop your CV here</p>
                      <p className="text-sm text-muted">PDF, under 5 MB</p>
                      <div className="mt-5 flex flex-wrap justify-center gap-2">
                        <button className="btn-primary" onClick={() => fileRef.current?.click()}><FileText size={15} /> Choose PDF</button>
                        <button className="btn-ghost" onClick={useSample}>Try a sample CV</button>
                        <button className="btn-ghost" onClick={() => setPaste(true)}>Paste text instead</button>
                      </div>
                    </>
                  )}
                  <input ref={fileRef} type="file" accept="application/pdf" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) parse(f); }} />
                </div>
              ) : (
                <div className="mt-8">
                  <textarea className="input h-56 font-mono text-xs" value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste your CV or LinkedIn 'About + Experience' text" />
                  <div className="mt-3 flex gap-2">
                    <button className="btn-primary" disabled={busy || text.length < 50} onClick={() => parse(undefined, text)}>{busy ? <Loader2 className="animate-spin" size={15} /> : null} Continue</button>
                    <button className="btn-ghost" onClick={() => setPaste(false)}>Upload PDF instead</button>
                  </div>
                </div>
              )}
              {err && <p className="mt-4 text-sm text-red-600">{err}</p>}
            </div>
          )}

          {step === 1 && (
            <div className="space-y-6">
              <div>
                <h1 className="text-3xl font-semibold tracking-tight">A few questions.</h1>
                <p className="mt-2 text-muted">These are the details a CV doesn&apos;t capture, and often the best openers.</p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div><label className="label">Where did you grow up?</label><input className="input" value={p.hometown} onChange={(e) => up({ hometown: e.target.value })} placeholder="e.g. Jaipur" /></div>
                <div><label className="label">High school</label><input className="input" value={p.school} onChange={(e) => up({ school: e.target.value })} placeholder="e.g. DPS R.K. Puram" /></div>
              </div>
              <div><label className="label">What do you spend real time on outside school or work?</label>
                <textarea className="input h-20" value={p.outside} onChange={(e) => up({ outside: e.target.value })} placeholder="e.g. quizzing, running a college fest, open-source, cricket" /></div>
              <div><label className="label">What are you looking for?</label>
                <textarea className="input h-20" value={p.goal} onChange={(e) => up({ goal: e.target.value })} placeholder="e.g. backend engineering roles at early-stage fintech or AI startups in Bengaluru" /></div>
              <div className="flex gap-2">
                <button className="btn-primary" onClick={() => setStep(2)}>Continue <ArrowRight size={15} /></button>
                <button className="btn-ghost" onClick={() => setStep(0)}>Back</button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              <div>
                <h1 className="text-3xl font-semibold tracking-tight">Check the facts.</h1>
                <p className="mt-2 text-muted">Emails only use what&apos;s here, so fix anything wrong and add what we missed.</p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div><label className="label">Name</label><input className="input" value={p.name} onChange={(e) => up({ name: e.target.value })} /></div>
                <div><label className="label">Your email</label><input className="input" value={p.email} onChange={(e) => up({ email: e.target.value })} /></div>
              </div>
              <div><label className="label">How you introduce yourself</label>
                <input className="input" value={p.headline} onChange={(e) => up({ headline: e.target.value })} placeholder="a final-year CS student at IIT Bombay" />
                <p className="mt-1 text-xs text-muted">Used as “I&apos;m {p.name || "Name"}, {p.headline || "…"}.”</p></div>
              <div><label className="label">Education</label><TagInput value={p.education} onChange={(v) => up({ education: v })} placeholder="IIT Bombay" /></div>
              <div><label className="label">Companies (jobs & internships)</label><TagInput value={p.companies} onChange={(v) => up({ companies: v })} placeholder="Razorpay" /></div>
              <div><label className="label">Skills</label><TagInput value={p.skills} onChange={(v) => up({ skills: v })} /></div>
              <div><label className="label">Sectors & interests</label><TagInput value={p.interests} onChange={(v) => up({ interests: v })} placeholder="AI, Fintech, Space tech…" /></div>
              <div><label className="label">Cities</label><TagInput value={p.cities} onChange={(v) => up({ cities: v })} placeholder="Bengaluru" /></div>
              <div className="flex gap-2 pt-2">
                <button className="btn-primary" disabled={!p.name} onClick={finish}>Find my people <ArrowRight size={15} /></button>
                <button className="btn-ghost" onClick={() => setStep(1)}>Back</button>
              </div>
            </div>
          )}
        </section>

        <aside className="card h-fit p-5 lg:sticky lg:top-6">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">What Kinship read</h2>
            {usedLlm !== null && <span className="text-xs text-muted">{usedLlm ? "rules + local LLM" : "rules"}</span>}
          </div>
          {!p.education.length && !p.companies.length ? (
            <p className="mt-3 text-sm text-muted">Facts from your CV and answers show up here.</p>
          ) : (
            <div className="mt-4 space-y-4">
              {p.name && <div className="text-sm"><b>{p.name}</b><div className="text-muted">{p.headline}</div></div>}
              {facts.filter(([, v]) => v.length).map(([k, v]) => (
                <div key={k}>
                  <div className="label">{k}</div>
                  <div className="flex flex-wrap gap-1.5">{v.map((x) => <span key={x} className="chip">{x}</span>)}</div>
                </div>
              ))}
              {(p.hometown || p.outside) && (
                <div>
                  <div className="label">From your answers</div>
                  <p className="text-sm text-ink/80">{[p.hometown && `Grew up in ${p.hometown}`, p.school, p.outside].filter(Boolean).join(" · ")}</p>
                </div>
              )}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
