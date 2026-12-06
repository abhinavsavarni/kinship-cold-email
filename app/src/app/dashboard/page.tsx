"use client";
import Link from "next/link";
import { ArrowRight, CalendarClock } from "lucide-react";
import { useStore } from "@/lib/store";
import { personById } from "@/lib/clientData";
import { Initials, PageHeader, ReasonChip } from "@/components/ui";

export default function Dashboard() {
  const { profile, pipeline, drafts, ranked } = useStore();
  const entries = Object.values(pipeline);
  const reached = (s: string[]) => entries.filter((e) => e.history.some((h) => s.includes(h.stage))).length;
  const funnel = [
    { label: "Matches", n: ranked.filter((r) => r.score > 5).length },
    { label: "Drafted", n: Object.keys(drafts).length },
    { label: "Sent", n: reached(["Sent"]) },
    { label: "Replied", n: reached(["Replied"]) },
    { label: "Meetings", n: reached(["Meeting booked"]) },
  ];
  const max = Math.max(1, ...funnel.map((f) => f.n));
  const today = new Date().toISOString().slice(0, 10);
  const due = entries.filter((e) => e.stage === "Sent" && e.followUpOn && e.followUpOn <= today);
  const activity = entries.flatMap((e) => e.history.map((h) => ({ ...h, personId: e.personId }))).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 8);
  const next = ranked.filter((r) => r.score > 5 && !pipeline[r.person.id]).slice(0, 5);
  const sent = reached(["Sent"]);
  const replyRate = sent ? Math.round((reached(["Replied"]) / sent) * 100) : 0;

  return (
    <div className="space-y-6">
      <PageHeader title={`Hi ${profile?.name.split(" ")[0] ?? ""}`} sub="Your outreach at a glance." />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {funnel.map((f) => (
          <div key={f.label} className="card p-4">
            <div className="text-xs uppercase tracking-wide text-muted">{f.label}</div>
            <div className="mt-1 text-2xl font-semibold tabular-nums">{f.n}</div>
            <div className="mt-3 h-1.5 rounded-full bg-bg"><div className="h-1.5 rounded-full bg-accent" style={{ width: `${(f.n / max) * 100}%` }} /></div>
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <section className="card p-5 lg:col-span-2">
          <div className="mb-3 flex items-center justify-between"><h2 className="font-semibold">Best people to contact next</h2><Link href="/people" className="text-sm text-accent">All people →</Link></div>
          <ul className="divide-y divide-line">
            {next.map((r) => (
              <li key={r.person.id} className="flex items-center gap-3 py-2.5">
                <Initials name={r.person.name} size={32} />
                <div className="min-w-0 flex-1"><div className="truncate text-sm font-medium">{r.person.name} <span className="font-normal text-muted">· {r.person.startup.name}</span></div>
                  <div className="truncate text-xs text-muted">{r.reasons[0]?.detail}</div></div>
                <div className="hidden gap-1 sm:flex">{r.reasons.slice(0, 2).map((x) => <ReasonChip key={x.kind + x.label} r={x} />)}</div>
              </li>
            ))}
            {!next.length && <li className="py-4 text-sm text-muted">You&apos;ve started a conversation with every match. Nice.</li>}
          </ul>
        </section>

        <section className="card p-5">
          <h2 className="mb-1 font-semibold">Follow-ups due</h2>
          <p className="mb-3 text-xs text-muted">Reply rate so far: {replyRate}%</p>
          {due.length ? (
            <ul className="space-y-2">{due.map((e) => { const p = personById(e.personId)!; return (
              <li key={e.personId}><Link href={`/messages?person=${encodeURIComponent(p.id)}`} className="flex items-center gap-2 text-sm hover:text-accent"><CalendarClock size={14} className="text-warn" />{p.name} · {p.startup.name}</Link></li>); })}</ul>
          ) : <p className="text-sm text-muted">Nothing due. Sent emails get a 5-day follow-up reminder.</p>}
        </section>
      </div>

      <section className="card p-5">
        <h2 className="mb-3 font-semibold">Recent activity</h2>
        {activity.length ? (
          <ul className="space-y-2 text-sm">
            {activity.map((a, i) => { const p = personById(a.personId); return (
              <li key={i} className="flex items-center gap-3"><span className="w-28 shrink-0 text-xs text-muted">{new Date(a.at).toLocaleString([], { dateStyle: "short", timeStyle: "short" })}</span>
                <span><b>{a.stage}</b> · {p?.name} ({p?.startup.name}){a.note ? <span className="text-muted"> · {a.note}</span> : null}</span></li>); })}
          </ul>
        ) : (
          <Link href="/people" className="btn-primary w-fit">Find people to contact <ArrowRight size={15} /></Link>
        )}
      </section>
    </div>
  );
}
