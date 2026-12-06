"use client";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Check, Copy, ExternalLink, Loader2, Paperclip, Pencil, RefreshCw } from "lucide-react";
import { useStore } from "@/lib/store";
import { useDrafter } from "@/lib/useDrafter";
import { EmailLabel, EmailProvenance, Empty, PageHeader, TINT, matchType } from "@/components/ui";
import type { MatchReason } from "@/lib/types";
import { useStatus } from "@/components/Shell";
import { personById } from "@/lib/clientData";

function MessagesInner() {
  const { drafts, pipeline, profile, ranked, saveDraft, setStage, getCv } = useStore();
  const { draftOne } = useDrafter();
  const status = useStatus();
  const params = useSearchParams();
  const router = useRouter();
  const [tab, setTab] = useState<"drafts" | "sent">("drafts");
  const [busy, setBusy] = useState<"" | "regen" | "send">("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [editing, setEditing] = useState(false);
  const [hovered, setHovered] = useState<string | null>(null); // fact under the pointer or keyboard focus
  const [pinned, setPinned] = useState<string | null>(null);   // fact chosen by clicking the letter or the margin

  const all = useMemo(() => Object.values(drafts).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)), [drafts]);
  const isSent = (id: string) => ["Sent", "Replied", "Meeting booked", "Closed"].includes(pipeline[id]?.stage ?? "");
  const list = all.filter((d) => (tab === "sent") === isSent(d.personId));
  const activeId = params.get("person") ?? list[0]?.personId;
  const d = activeId ? drafts[activeId] : undefined;
  const person = activeId ? personById(activeId) : undefined;
  const counts = { drafts: all.filter((x) => !isSent(x.personId)).length, sent: all.filter((x) => isSent(x.personId)).length };

  useEffect(() => { setMsg(null); setEditing(false); setHovered(null); setPinned(null); }, [activeId]);
  useEffect(() => { if (activeId && isSent(activeId)) setTab("sent"); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId]);

  if (!all.length) return (
    <>
      <PageHeader title="No drafts yet." />
      <Empty title="Pick the founders you want to write to.">Select them on <a className="link" href="/people">People</a> and choose Draft emails. Each draft only uses facts you both share.</Empty>
    </>
  );

  // Letter <-> margin links. A span whose text was edited away simply stops highlighting.
  const kindOf = (fact: string): MatchReason["kind"] =>
    d?.factSpans?.find((x) => x.fact === fact)?.kind ?? ranked.find((r) => r.person.id === activeId)?.reasons.find((r) => r.detail === fact)?.kind ?? "sector";
  const lit = hovered ?? pinned;
  const segments: { text: string; facts: string[]; id?: string }[] = [];
  if (d) {
    const ranges = new Map<string, { start: number; facts: string[] }>();
    for (const sp of d.factSpans ?? []) {
      const start = sp.text ? d.body.indexOf(sp.text) : -1;
      if (start < 0) continue;
      const r = ranges.get(sp.text) ?? { start, facts: [] };
      r.facts.push(sp.fact);
      ranges.set(sp.text, r);
    }
    let pos = 0;
    [...ranges.entries()].sort((a, b) => a[1].start - b[1].start).forEach(([text, r], i) => {
      if (r.start < pos) return; // overlapping span: keep the first
      if (r.start > pos) segments.push({ text: d.body.slice(pos, r.start), facts: [] });
      segments.push({ text, facts: r.facts, id: `use-${i}` });
      pos = r.start + text.length;
    });
    segments.push({ text: d.body.slice(pos), facts: [] });
  }
  const spanIdFor = (fact: string) => segments.find((x) => x.facts.includes(fact))?.id;

  const edit = (patch: Partial<typeof d>) => d && saveDraft({ ...d, ...patch, updatedAt: new Date().toISOString() });
  const to = person?.email?.best.email ?? "";

  async function regen() {
    if (!activeId) return;
    setBusy("regen");
    await draftOne(activeId, true);
    setBusy("");
  }

  async function sendTest() {
    if (!d) return;
    setBusy("send"); setMsg(null);
    try {
      const attachment = profile?.cvFileName ? await getCv() : null;
      const r = await fetch("/api/send", { method: "POST", body: JSON.stringify({ intendedTo: to, subject: d.subject, body: d.body, attachment }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      setStage(d.personId, "Sent", `Test send delivered to ${j.deliveredTo}`);
      setMsg({ ok: true, text: `Sent to your test inbox, ${j.deliveredTo}. Moved to Sent, with a follow-up suggested in 5 days.` });
    } catch (e) {
      setMsg({ ok: false, text: `Couldn't send: ${(e as Error).message}. Check the SMTP settings in .env.local, or use Copy and send it yourself.` });
    } finally { setBusy(""); }
  }

  // Gmail compose is addressed only to a published (or mailbox-verified) address. A pattern guess is never
  // filled in: the To field stays empty so the person types an address they have checked themselves.
  const best = person?.email?.best;
  const verifiedTo = best && (best.status === "published" || best.status === "valid") ? best.email : "";
  const gmail = d ? `https://mail.google.com/mail/?view=cm&fs=1${verifiedTo ? `&to=${encodeURIComponent(verifiedTo)}` : ""}&su=${encodeURIComponent(d.subject)}&body=${encodeURIComponent(d.body)}` : "#";

  return (
    <div>
      <PageHeader title="Read each email before it goes."
        sub="Edit anything. Gmail opens addressed to the founder only when their address is published; otherwise you add it yourself." />

      <div className="grid gap-8 lg:grid-cols-[260px_1fr]">
        <div className="min-w-0">
          <div className="mb-2 flex gap-4 text-sm" role="tablist">
            {(["drafts", "sent"] as const).map((t) => (
              <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)}
                className={`border-b-2 pb-1.5 capitalize ${tab === t ? "border-accent font-medium text-ink" : "border-transparent text-muted hover:text-ink"}`}>
                {t} <span className="text-muted">{counts[t]}</span>
              </button>
            ))}
          </div>
          <ul className="max-h-[40vh] overflow-y-auto border-t border-line lg:max-h-[70vh]">
            {list.map((x) => {
              const p = personById(x.personId);
              if (!p) return null;
              const on = x.personId === activeId;
              return (
                <li key={x.personId}>
                  <button onClick={() => router.replace(`/messages?person=${encodeURIComponent(x.personId)}`)} aria-current={on || undefined}
                    className={`block w-full border-b border-l-2 border-b-line py-3 pl-3 pr-2 text-left ${on ? "border-l-accent bg-panel" : "border-l-transparent hover:bg-panel/60"}`}>
                    <div className="truncate text-sm font-medium text-ink">{p.name}</div>
                    <div className="truncate text-xs text-muted">{p.startup.name}</div>
                    <div className="mt-1 truncate text-xs text-muted/90">{x.subject}</div>
                  </button>
                </li>
              );
            })}
            {!list.length && <li className="py-8 text-center text-sm text-muted">{tab === "sent" ? "Nothing sent yet." : "Every draft has been sent."}</li>}
          </ul>
        </div>

        {d && person ? (
          <div className="grid min-w-0 gap-8 xl:grid-cols-[minmax(0,1fr)_220px]">
            <div>
              <article className="sheet px-6 py-6 md:px-10 md:py-9">
                <dl className="grid grid-cols-[64px_1fr] items-baseline gap-y-2 border-b border-line pb-4 text-sm">
                  <dt className="text-muted">To</dt>
                  <dd className="min-w-0 truncate">{person.name}{" "}
                    {verifiedTo ? <span className="text-muted">&lt;{verifiedTo}&gt;</span>
                      : <span className="text-muted">(no published address, you add it)</span>}</dd>
                  <dt className="text-muted"><label htmlFor="subject">Subject</label></dt>
                  <dd><input id="subject" className="w-full bg-transparent py-0.5 font-medium text-ink outline-none focus:underline focus:decoration-accent/40 focus:underline-offset-4" value={d.subject} onChange={(e) => edit({ subject: e.target.value })} /></dd>
                </dl>
                <div className="mt-3 flex justify-end">
                  <button type="button" className="btn-quiet py-1 text-xs" aria-pressed={editing} onClick={() => setEditing((e) => !e)}>
                    {editing ? <><Check size={13} /> Done editing</> : <><Pencil size={13} /> Edit</>}
                  </button>
                </div>
                {editing ? (
                  <textarea aria-label="Email body" autoFocus value={d.body} onChange={(e) => edit({ body: e.target.value })}
                    className="mt-1 min-h-[22rem] w-full resize-none bg-transparent font-serif text-[1.08rem] leading-[1.7] text-ink outline-none [field-sizing:content]" />
                ) : (
                  <div aria-label="Email body" className="mt-1 min-h-[22rem] whitespace-pre-wrap font-serif text-[1.08rem] leading-[1.7] text-ink">
                    {segments.map((seg, i) => {
                      if (!seg.id) return <span key={i}>{seg.text}</span>;
                      const on = !!lit && seg.facts.includes(lit);
                      const t = TINT[matchType(kindOf(on && lit ? lit : seg.facts[0]))];
                      const pin = () => setPinned((p) => (p && seg.facts.includes(p) ? null : seg.facts[0]));
                      // A span, not a <button>: buttons lay out as inline-blocks and would break the paragraph.
                      return (
                        <span key={i} id={seg.id} role="button" tabIndex={0} aria-pressed={on}
                          aria-label={`${seg.text} (uses: ${seg.facts.join("; ")})`}
                          onClick={pin} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pin(); } }}
                          className={`cursor-pointer rounded-[2px] text-left [box-decoration-break:clone] transition-colors duration-150 ${on ? t.mark : `underline decoration-dotted decoration-1 underline-offset-[5px] ${t.deco}`}`}>
                          {seg.text}
                        </span>
                      );
                    })}
                  </div>
                )}
                {profile?.cvFileName && (
                  <div className="mt-4 flex items-center gap-1.5 border-t border-line pt-3 text-xs text-muted">
                    <Paperclip size={13} aria-hidden />
                    {status?.smtp ? <>{profile.cvFileName} is attached</> : <>Attach {profile.cvFileName} in Gmail before sending</>}
                  </div>
                )}
              </article>

              <div className="sticky bottom-0 z-10 -mx-1 mt-4 flex flex-wrap items-center gap-2 border-t border-line bg-bg/95 px-1 py-3 backdrop-blur">
                {status?.smtp ? (
                  <button className="btn-primary" onClick={sendTest} disabled={!!busy}>{busy === "send" && <Loader2 size={15} className="animate-spin" />} Send test to me</button>
                ) : (
                  <a className="btn-primary" href={gmail} target="_blank" rel="noreferrer">
                    {verifiedTo ? `Open in Gmail, addressed to ${person.name.split(" ")[0]}` : "Open in Gmail"} <ExternalLink size={14} /></a>
                )}
                <button className="btn-ghost" onClick={regen} disabled={!!busy}>{busy === "regen" ? <Loader2 size={15} className="animate-spin" /> : <RefreshCw size={14} />} Rewrite</button>
                <button className="btn-ghost" onClick={() => { navigator.clipboard.writeText(`Subject: ${d.subject}\n\n${d.body}`); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>
                  {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? "Copied" : "Copy"}</button>
                {!isSent(d.personId) && <button className="btn-quiet" onClick={() => setStage(d.personId, "Sent", "Marked as sent manually")}>Mark as sent</button>}
              </div>
              {!status?.smtp && (
                <p className="mt-2 text-xs text-muted">
                  {verifiedTo
                    ? <>Gmail opens addressed to {verifiedTo}, the address {person.name.split(" ")[0]} published.</>
                    : <>No published address for {person.name.split(" ")[0]}, so the To field in Gmail is left empty. Add the address yourself once you&apos;ve checked it.</>}
                </p>
              )}
              {msg && <p role="status" className={`mt-3 text-sm ${msg.ok ? "text-good" : "text-red-700"}`}>{msg.text}</p>}
            </div>

            <aside className="space-y-7 text-sm xl:pt-6">
              <section>
                <h2 className="mb-2 font-serif text-[1.1rem]">What this email rests on</h2>
                {d.factsUsed.length ? (
                  <>
                    <ul className="space-y-1.5 leading-snug">
                      {d.factsUsed.map((f) => {
                        const t = TINT[matchType(kindOf(f))];
                        const used = !editing && spanIdFor(f);
                        return (
                          <li key={f}>
                            <button type="button" aria-describedby={used || undefined} aria-pressed={pinned === f}
                              onMouseEnter={() => setHovered(f)} onMouseLeave={() => setHovered(null)}
                              onFocus={() => setHovered(f)} onBlur={() => setHovered(null)}
                              onClick={() => setPinned((p) => (p === f ? null : f))}
                              className={`block w-full rounded-r-[3px] border-l-2 py-1 pl-3 pr-1 text-left transition-colors duration-150 ${t.rule} ${lit === f ? t.mark : ""}`}>
                              {f}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                    <p className="mt-2 text-xs text-muted">Point at a fact, or select it, to see the sentence that uses it.</p>
                  </>
                ) : <p className="text-muted">Nothing shared, so it only talks about {person.startup.name}&apos;s work.</p>}
                {d.generatedBy === "llm" && <p className="mt-3 text-xs leading-relaxed text-muted">If the model mentions a name, number or claim outside these facts, that sentence is swapped for a template one before you see it.</p>}
              </section>
              <section>
                <h2 className="mb-2 font-serif text-[1.1rem]">How it was written</h2>
                <p className="leading-snug text-muted">{d.generatedBy === "example"
                  ? "An example draft, written to show the format. Your own drafts come from the template, or from a local model if one is running."
                  : d.generatedBy === "llm" ? `A fixed template, with two sentences by ${status?.llm ?? "a local model"} on this machine.` : "A fixed template, filled with the facts above."}</p>
              </section>
              <section>
                <h2 className="mb-2 font-serif text-[1.1rem]">The address</h2>
                {person.email ? (
                  <>
                    <p className="flex flex-wrap items-center gap-2"><span className="text-ink">{person.email.best.email}</span> <EmailLabel c={person.email.best} /></p>
                    <p className="mt-1 leading-snug text-muted"><EmailProvenance c={person.email.best} domain={person.startup.domain} /></p>
                  </>
                ) : <p className="leading-snug text-muted">No address found for this founder.</p>}
              </section>
            </aside>
          </div>
        ) : <Empty title="Choose a draft on the left." />}
      </div>
    </div>
  );
}

export default function MessagesPage() {
  return <Suspense><MessagesInner /></Suspense>;
}
