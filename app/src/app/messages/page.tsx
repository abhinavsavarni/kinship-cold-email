"use client";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Check, Copy, ExternalLink, Loader2, RefreshCw, Send, ShieldCheck } from "lucide-react";
import { useStore } from "@/lib/store";
import { useDrafter } from "@/lib/useDrafter";
import { Empty, Initials, PageHeader } from "@/components/ui";
import { useStatus } from "@/components/Shell";
import { personById } from "@/lib/clientData";

function MessagesInner() {
  const { drafts, pipeline, profile, saveDraft, setStage, getCv } = useStore();
  const { draftOne } = useDrafter();
  const status = useStatus();
  const params = useSearchParams();
  const router = useRouter();
  const [tab, setTab] = useState<"drafts" | "sent">("drafts");
  const [busy, setBusy] = useState<"" | "regen" | "send">("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const all = useMemo(() => Object.values(drafts).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)), [drafts]);
  const isSent = (id: string) => ["Sent", "Replied", "Meeting booked", "Closed"].includes(pipeline[id]?.stage ?? "");
  const list = all.filter((d) => (tab === "sent") === isSent(d.personId));
  const activeId = params.get("person") ?? list[0]?.personId;
  const d = activeId ? drafts[activeId] : undefined;
  const person = activeId ? personById(activeId) : undefined;

  useEffect(() => { setMsg(null); }, [activeId]);
  useEffect(() => { if (activeId && isSent(activeId)) setTab("sent"); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId]);

  if (!all.length) return (
    <>
      <PageHeader title="Messages" />
      <Empty title="No drafts yet.">Pick people on the <a className="text-accent underline" href="/people">People</a> page and click Generate emails.</Empty>
    </>
  );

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
      setMsg({ ok: true, text: `Sent to your test inbox (${j.deliveredTo}). Moved to Sent; follow-up reminder set for 5 days.` });
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    } finally { setBusy(""); }
  }

  // Safety: Gmail compose is addressed to the user's own email, never the founder's, during the assignment.
  const gmail = d ? `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(profile?.email ?? "")}&su=${encodeURIComponent("[TEST] " + d.subject)}&body=${encodeURIComponent(`[Would go to ${to}]\n\n${d.body}`)}` : "#";

  return (
    <div>
      <PageHeader title="Messages" sub="Review, edit and send. Nothing goes out without you.">
        <div className="flex rounded-lg border border-line bg-panel p-0.5 text-sm">
          {(["drafts", "sent"] as const).map((t) => (
            <button key={t} onClick={() => setTab(t)} className={`rounded-md px-3 py-1 capitalize ${tab === t ? "bg-accent-soft font-medium text-accent" : "text-muted"}`}>
              {t} ({all.filter((x) => (t === "sent") === isSent(x.personId)).length})
            </button>
          ))}
        </div>
      </PageHeader>

      <div className="grid gap-4 lg:grid-cols-[300px_1fr]">
        <div className="card max-h-[75vh] overflow-y-auto">
          {list.map((x) => {
            const p = personById(x.personId);
            if (!p) return null;
            return (
              <button key={x.personId} onClick={() => router.replace(`/messages?person=${encodeURIComponent(x.personId)}`)}
                className={`flex w-full gap-3 border-b border-line px-4 py-3 text-left last:border-0 ${x.personId === activeId ? "bg-accent-soft/60" : "hover:bg-bg"}`}>
                <Initials name={p.name} size={32} />
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium">{p.name} <span className="font-normal text-muted">· {p.startup.name}</span></div>
                  <div className="truncate text-xs text-muted">{x.subject}</div>
                </div>
              </button>
            );
          })}
          {!list.length && <p className="p-6 text-center text-sm text-muted">Nothing here yet.</p>}
        </div>

        {d && person ? (
          <div className="card p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm">
                <span className="text-muted">To </span><b>{person.name}</b> <span className="font-mono text-xs text-muted">&lt;{to}&gt;</span>
                <span className="ml-2 text-xs text-muted">({Math.round((person.email?.best.confidence ?? 0) * 100)}% pattern confidence)</span>
              </div>
              <span className={`chip ${d.generatedBy === "llm" ? "border-indigo-200 bg-indigo-50 text-indigo-700" : ""}`}>{d.generatedBy === "llm" ? "Written with local LLM" : "Template"}</span>
            </div>
            <label className="label">Subject</label>
            <input className="input mb-3" value={d.subject} onChange={(e) => edit({ subject: e.target.value })} />
            <label className="label">Body</label>
            <textarea className="input h-80 leading-relaxed" value={d.body} onChange={(e) => edit({ body: e.target.value })} />
            {profile?.cvFileName && (status?.smtp ? <p className="mt-2 text-xs text-muted">📎 {profile.cvFileName} will be attached</p> : <p className="mt-2 text-xs text-muted">Attach {profile.cvFileName} in Gmail before sending.</p>)}

            <div className="mt-4 rounded-lg bg-bg p-3 text-xs">
              <div className="mb-1 flex items-center gap-1.5 font-medium"><ShieldCheck size={14} className="text-good" /> Grounded in these facts</div>
              {d.factsUsed.length ? <ul className="list-disc space-y-0.5 pl-5 text-muted">{d.factsUsed.map((f) => <li key={f}>{f}</li>)}</ul> : <p className="text-muted">No shared facts. This email only references the company.</p>}
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              {status?.smtp ? (
                <button className="btn-primary" onClick={sendTest} disabled={!!busy}>{busy === "send" ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />} Send test to me</button>
              ) : (
                <a className="btn-primary" href={gmail} target="_blank" rel="noreferrer"><ExternalLink size={15} /> Open in Gmail (to me)</a>
              )}
              <button className="btn-ghost" onClick={regen} disabled={!!busy}>{busy === "regen" ? <Loader2 size={15} className="animate-spin" /> : <RefreshCw size={15} />} Regenerate</button>
              <button className="btn-ghost" onClick={() => { navigator.clipboard.writeText(`Subject: ${d.subject}\n\n${d.body}`); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>
                {copied ? <Check size={15} /> : <Copy size={15} />} Copy</button>
              {!isSent(d.personId) && <button className="btn-ghost" onClick={() => setStage(d.personId, "Sent", "Marked as sent manually")}>Mark as sent</button>}
            </div>
            {msg && <p className={`mt-3 text-sm ${msg.ok ? "text-good" : "text-red-600"}`}>{msg.text}</p>}
            <p className="mt-3 text-xs text-muted">Safety rail: during this assignment every send goes to your own inbox, never to the founder.</p>
          </div>
        ) : <Empty title="Select a draft" />}
      </div>
    </div>
  );
}

export default function MessagesPage() {
  return <Suspense><MessagesInner /></Suspense>;
}
