"use client";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { emptyProfile, useStore } from "@/lib/store";
import { isSuspiciousName } from "@/lib/normalize";
import { TagInput } from "@/components/ui";
import { FindingSequence } from "@/components/FindingSequence";
import type { Profile } from "@/lib/types";
import { startups } from "@/lib/clientData";

type Step = 0 | 1 | 2;
const STEPS = ["Your CV", "A few questions", "Check the facts"];
const FOUNDERS = startups.reduce((n, s) => n + s.founders.length, 0);

export default function Onboarding() {
  const router = useRouter();
  const { adoptProfile, loadDemo, saveCv, profile: existing, drafts, pipeline, ranked, demo } = useStore();
  const [seq, setSeq] = useState<Profile | null>(null);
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
      // A different person's CV starts from a blank profile, so old answers don't leak into the new one.
      setP((x) => {
        const base = existing && x.name && j.facts.name && x.name.toLowerCase() === String(j.facts.name).toLowerCase() ? x : emptyProfile();
        return { ...base, ...j.facts, cvFileName: file?.name };
      });
      setUsedLlm(j.usedLlm);
      setStep(1);
    } catch (e) {
      setErr(`${(e as Error).message}. Try another PDF, or paste the text instead.`);
    } finally { setBusy(false); }
  }

  async function useSample() {
    const blob = await (await fetch("/sample-cv.pdf")).blob();
    await parse(new File([blob], "Arjun_Mehta_Sample_CV.pdf", { type: "application/pdf" }));
    setP((x) => ({ ...x, hometown: x.hometown || "New Delhi", school: x.school || "Delhi Public School, R.K. Puram", outside: x.outside || "Playing cricket, building side projects for farmers", goal: x.goal || "Software engineering roles at AI or fintech startups" }));
  }

  // Drafts and pipeline from a previous CV belong to someone else: ask before mixing them with this one.
  const prevCount = { drafts: Object.keys(drafts).length, people: Object.keys(pipeline).length };
  const needsChoice = !demo && !!existing?.name && !!p.name && existing.name.trim().toLowerCase() !== p.name.trim().toLowerCase() && (prevCount.drafts + prevCount.people) > 0;
  const nameLooksWrong = !!p.name && isSuspiciousName(p.name);

  // The "finding your people" moment plays once per profile; after that, onboarding goes straight to People.
  const seqKey = (prof: Profile) => `kinship:seq:${prof.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-") || "anon"}`;
  function land(prof: Profile) {
    let seen = false;
    try { seen = localStorage.getItem(seqKey(prof)) === "1"; localStorage.setItem(seqKey(prof), "1"); } catch {}
    if (seen) router.push("/people"); else setSeq(prof);
  }

  function finish(mode: "fresh" | "keep") {
    adoptProfile(p, mode);
    land(p);
  }

  async function seeDemo() {
    setBusy(true); setErr("");
    try {
      const d = (await import("../../../data/demo.json")).default as unknown as Parameters<typeof loadDemo>[0];
      await loadDemo(d);
      land(d.profile);
    } catch (e) {
      setErr(`Couldn't load the demo: ${(e as Error).message}`);
    } finally { setBusy(false); }
  }

  const facts: [string, string[]][] = [
    ["Studied at", p.education], ["Worked at", p.companies], ["Skills", p.skills], ["Cares about", p.interests], ["Cities", p.cities],
    ["Certificates", p.certifications ?? []],
  ];
  const hasFacts = p.education.length > 0 || p.companies.length > 0;
  const dark = step === 0;

  return (
    // Step 1 is the app's one bold surface: deep ink (the accent, darkened). Later steps return to paper.
    <div className={`min-h-screen transition-colors duration-500 ${dark ? "on-dark bg-hero" : "bg-bg"}`}>
      <header className="mx-auto flex h-14 max-w-[1240px] items-center px-4 md:px-8">
        <span className={`font-serif text-[1.45rem] leading-none transition-colors duration-500 ${dark ? "text-white" : ""}`}>Kinship</span>
      </header>

      <div className="mx-auto grid max-w-[1240px] gap-12 px-4 pb-20 pt-6 md:px-8 lg:grid-cols-[minmax(0,1fr)_400px] lg:pt-12">
        <section className="max-w-2xl">
          <ol className="mb-10 flex flex-wrap gap-x-6 gap-y-2 text-sm" aria-label="Steps">
            {STEPS.map((s, i) => (
              <li key={s} aria-current={i === step ? "step" : undefined} className={`flex items-baseline gap-2 ${i === step ? (dark ? "text-white" : "text-ink") : dark ? "text-[#9aa6c4]" : "text-muted"}`}>
                <span className={`font-serif text-lg ${i === step ? (dark ? "text-[#a9b8ff]" : "text-accent") : ""}`}>{i + 1}</span>
                <span className={i === step ? "font-medium" : ""}>{s}</span>
              </li>
            ))}
          </ol>

          {step === 0 && (
            <div>
              <h1 className="font-serif text-[2.6rem] leading-[1.08] tracking-[-0.01em] text-white md:text-[3.4rem]">Write to founders who went where you went.</h1>
              <p className="mt-5 max-w-xl text-[1.05rem] leading-relaxed text-[#c3cbe0]">
                Kinship reads your CV, finds the Indian startup founders you share a college, company or sector with, and drafts a short email that only says what&apos;s true for both of you. Your CV is read once and kept only in this browser.
              </p>
              <div
                onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
                onDragLeave={() => setDrag(false)}
                onDrop={(e) => { e.preventDefault(); setDrag(false); const f = e.dataTransfer.files[0]; if (f) parse(f); }}
                className={`sheet mt-10 rounded-[10px] px-6 py-8 outline-2 outline-offset-4 ${drag ? "outline outline-dashed outline-[#a9b8ff]" : ""}`}>
                {paste ? (
                  <>
                    <label className="label" htmlFor="cvtext">Your CV as text</label>
                    <textarea id="cvtext" className="input h-56 text-sm" value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste your CV, or the About and Experience sections of your LinkedIn" />
                    <div className="mt-3 flex gap-2">
                      <button className="btn-primary" disabled={busy || text.length < 50} onClick={() => parse(undefined, text)}>{busy && <Loader2 className="animate-spin" size={15} />} Continue</button>
                      <button className="btn-ghost" onClick={() => setPaste(false)}>Upload a PDF instead</button>
                    </div>
                  </>
                ) : busy ? (
                  <div role="status" className="flex items-center gap-2 text-muted"><Loader2 className="animate-spin" size={18} /> Reading your CV. This takes a few seconds.</div>
                ) : (
                  <>
                    <p className="font-medium">Drop your CV here, or choose a file</p>
                    <p className="mt-1 text-sm text-muted">PDF, under 5 MB</p>
                    <div className="mt-6 flex flex-wrap gap-2">
                      <button className="btn-primary" onClick={() => fileRef.current?.click()}>Choose PDF</button>
                      <button className="btn-ghost" onClick={useSample}>Try a sample CV</button>
                      <button className="btn-ghost" onClick={seeDemo}>See a demo</button>
                      <button className="btn-quiet" onClick={() => setPaste(true)}>Paste text instead</button>
                    </div>
                  </>
                )}
                {err && <p role="alert" className="mt-4 text-sm text-red-700">{err}</p>}
                <input ref={fileRef} type="file" accept="application/pdf" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) parse(f); }} />
              </div>
              <p className="mt-10 border-t border-white/15 pt-4 text-sm text-[#c3cbe0]">
                {startups.length} Indian startups and {FOUNDERS} founders, chosen by hand. Founder backgrounds come from public sources, linked on each profile. &ldquo;See a demo&rdquo; loads a sample profile with example drafts.
              </p>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-6">
              <div>
                <h1 className="display">A few things a CV doesn&apos;t say.</h1>
                <p className="mt-3 text-muted">These often make the best openers. Skip any you like.</p>
              </div>
              <div className="grid gap-5 sm:grid-cols-2">
                <div><label className="label" htmlFor="home">Where did you grow up?</label><input id="home" className="input" value={p.hometown} onChange={(e) => up({ hometown: e.target.value })} placeholder="e.g. Jaipur" /></div>
                <div><label className="label" htmlFor="school">High school</label><input id="school" className="input" value={p.school} onChange={(e) => up({ school: e.target.value })} placeholder="e.g. DPS R.K. Puram" /></div>
              </div>
              <div><label className="label" htmlFor="out">What do you spend real time on outside school or work?</label>
                <textarea id="out" className="input h-20" value={p.outside} onChange={(e) => up({ outside: e.target.value })} placeholder="e.g. quizzing, running a college fest, open source, cricket" /></div>
              <div><label className="label" htmlFor="goal">What are you looking for?</label>
                <textarea id="goal" className="input h-20" value={p.goal} onChange={(e) => up({ goal: e.target.value })} placeholder="e.g. backend engineering roles at early-stage fintech or AI startups" /></div>
              <div className="flex gap-2">
                <button className="btn-primary" onClick={() => setStep(2)}>Continue</button>
                <button className="btn-ghost" onClick={() => setStep(0)}>Back</button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-6">
              <div>
                <h1 className="display">Check what Kinship read.</h1>
                <p className="mt-3 text-muted">Emails use nothing beyond this page, so fix anything wrong and add what was missed.</p>
              </div>
              <div className="grid gap-5 sm:grid-cols-2">
                <div><label className="label" htmlFor="name">Name</label><input id="name" className="input" aria-describedby={nameLooksWrong ? "name-warn" : undefined} value={p.name} onChange={(e) => up({ name: e.target.value })} />
                  {nameLooksWrong && <p id="name-warn" className="mt-1 text-xs text-warn">This looks like a company or a heading, not your name. Every email is signed with it, so please check.</p>}</div>
                <div><label className="label" htmlFor="email">Your email</label><input id="email" className="input" value={p.email} onChange={(e) => up({ email: e.target.value })} /></div>
              </div>
              <div><label className="label" htmlFor="headline">How you introduce yourself</label>
                <input id="headline" className="input" value={p.headline} onChange={(e) => up({ headline: e.target.value })} placeholder="e.g. a final-year Computer Science student at your college" />
                <p className="hint">Completes the sentence &ldquo;I&apos;m {p.name || "your name"}, …&rdquo;</p></div>
              <div><label className="label" htmlFor="edu">Colleges</label><TagInput id="edu" value={p.education} onChange={(v) => up({ education: v })} placeholder="Your college" />
                {!p.education.length && <p className="mt-1 text-xs text-warn">We couldn&apos;t find your college. Add it so we can match you with alumni.</p>}</div>
              <div><label className="label" htmlFor="co">Companies, including internships</label><TagInput id="co" value={p.companies} onChange={(v) => up({ companies: v })} placeholder="Company name" /></div>
              <div><label className="label" htmlFor="sk">Skills</label><TagInput id="sk" value={p.skills} onChange={(v) => up({ skills: v })} /></div>
              <div><label className="label" htmlFor="in">Sectors you care about</label><TagInput id="in" value={p.interests} onChange={(v) => up({ interests: v })} placeholder="A sector you'd like to work in" /></div>
              <div><label className="label" htmlFor="ci">Cities</label><TagInput id="ci" value={p.cities} onChange={(v) => up({ cities: v })} placeholder="Your city" /></div>
              {needsChoice ? (
                <div className="rounded-[10px] border border-line bg-panel p-5" role="group" aria-labelledby="fresh-title">
                  <p id="fresh-title" className="font-medium">Start fresh for {p.name}?</p>
                  <p className="mt-1 text-sm leading-relaxed text-muted">
                    This browser still has {prevCount.drafts} draft{prevCount.drafts === 1 ? "" : "s"} and {prevCount.people} {prevCount.people === 1 ? "person" : "people"} in the pipeline from a previous CV, saved as {existing!.name}.
                    Starting fresh clears them and keeps the CV you just uploaded. Drafts written under another name are removed either way.
                  </p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <button className="btn-primary" disabled={!p.name} onClick={() => finish("fresh")}>Start fresh</button>
                    <button className="btn-ghost" disabled={!p.name} onClick={() => finish("keep")}>Keep the pipeline</button>
                    <button className="btn-quiet" onClick={() => setStep(1)}>Back</button>
                  </div>
                </div>
              ) : (
                <div className="flex gap-2 pt-2">
                  <button className="btn-primary" disabled={!p.name} onClick={() => finish("keep")}>Find my founders</button>
                  <button className="btn-ghost" onClick={() => setStep(1)}>Back</button>
                </div>
              )}
            </div>
          )}
        </section>

        <aside className="h-fit lg:sticky lg:top-8">
          <div className="sheet px-7 py-7">
            <div className="flex items-baseline justify-between gap-3 border-b border-line pb-3">
              <h2 className="font-serif text-[1.2rem]">What Kinship read</h2>
              {usedLlm !== null && <span className="text-xs text-muted">{usedLlm ? "Rules, checked by a local model" : "Rules only"}</span>}
            </div>
            {!hasFacts ? (
              <p className="mt-4 text-sm leading-relaxed text-muted">Your introduction and the facts found in your CV will appear here, for you to check before anything is ranked.</p>
            ) : (
              <>
                <p className="mt-5 font-serif text-[1.15rem] leading-relaxed">&ldquo;I&apos;m {p.name || "…"}, {p.headline || "…"}.&rdquo;</p>
                <dl className="mt-5 space-y-3 text-sm">
                  {facts.filter(([, v]) => v.length).map(([k, v]) => (
                    <div key={k} className="grid grid-cols-[92px_1fr] gap-3 border-t border-line pt-3">
                      <dt className="text-muted">{k}</dt><dd>{v.join(", ")}</dd>
                    </div>
                  ))}
                  {(p.hometown || p.outside) && (
                    <div className="grid grid-cols-[92px_1fr] gap-3 border-t border-line pt-3">
                      <dt className="text-muted">Beyond the CV</dt>
                      <dd>{[p.hometown && `Grew up in ${p.hometown}`, p.school, p.outside].filter(Boolean).join(". ")}</dd>
                    </div>
                  )}
                </dl>
              </>
            )}
          </div>
        </aside>
      </div>
      {seq && <FindingSequence profile={seq} ranked={ranked} onDone={() => router.push("/people")} />}
    </div>
  );
}
