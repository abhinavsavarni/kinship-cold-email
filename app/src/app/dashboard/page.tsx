"use client";
import Link from "next/link";
import { useStore } from "@/lib/store";
import { personById } from "@/lib/clientData";
import { Initials, PageHeader, isStrong } from "@/components/ui";

export default function Dashboard() {
  const { profile, pipeline, drafts, ranked } = useStore();
  const entries = Object.values(pipeline);
  const reached = (s: string[]) => entries.filter((e) => e.history.some((h) => s.includes(h.stage))).length;
  const matches = ranked.filter((r) => r.score > 5);
  const sent = reached(["Sent"]);
  const funnel = [
    { label: "Share something with you", n: matches.length },
    { label: "Drafted", n: Object.keys(drafts).length },
    { label: "Sent", n: sent },
    { label: "Replied", n: reached(["Replied"]) },
    { label: "Meetings", n: reached(["Meeting booked"]) },
  ];
  const today = new Date().toISOString().slice(0, 10);
  const due = entries.filter((e) => e.stage === "Sent" && e.followUpOn && e.followUpOn <= today);
  const activity = entries.flatMap((e) => e.history.map((h) => ({ ...h, personId: e.personId }))).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 6);
  // One founder per company: skip co-founders of startups you've already drafted to or emailed.
  const contactedStartups = new Set(entries.filter((e) => e.stage !== "To contact").map((e) => e.personId.split(":")[0]));
  const next = matches.filter((r, i, a) => !pipeline[r.person.id] && !contactedStartups.has(r.person.startup.id)
    && a.findIndex((x) => x.person.startup.id === r.person.startup.id && !pipeline[x.person.id]) === i).slice(0, 6);
  const replyRate = sent ? Math.round((reached(["Replied"]) / sent) * 100) : null;
  const first = profile?.name.split(" ")[0] ?? "";

  const headline = sent
    ? `${first}, you've written to ${sent} of the ${matches.length} founders you share something with.`
    : `${first}, ${matches.length} founders share something with you. Start with the closest.`;

  return (
    <div>
      <PageHeader title={headline}
        sub={replyRate === null ? "Every match below is based on a fact from your CV and a sourced fact about the founder." : `Reply rate so far: ${replyRate}%. Follow-ups are suggested 5 days after a send.`} />

      <ol className="mb-12 grid grid-cols-2 border-y border-line sm:grid-cols-5">
        {funnel.map((f, i) => (
          <li key={f.label} className={`py-5 pr-4 sm:px-4 sm:first:pl-0 ${i ? "sm:border-l sm:border-line" : ""}`}>
            <div className="font-serif text-[2.4rem] leading-none text-ink">{f.n}</div>
            <div className="mt-2 text-sm text-muted">{f.label}</div>
          </li>
        ))}
      </ol>

      <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section className="min-w-0">
          <div className="mb-3 flex items-baseline justify-between">
            <h2 className="title">Write to these next</h2>
            <Link href="/people" className="link text-sm">See all {matches.length}</Link>
          </div>
          <ul className="border-t border-line">
            {next.map((r) => {
              const lead = r.reasons.find(isStrong) ?? r.reasons[0];
              return (
                <li key={r.person.id} className="border-b border-line">
                  <Link href={`/people?open=${encodeURIComponent(r.person.id)}`} className="group flex items-center gap-4 py-4">
                    <Initials name={r.person.name} size={38} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-medium text-ink group-hover:text-accent">{r.person.name}<span className="font-normal text-muted">, {r.person.role} at {r.person.startup.name}</span></div>
                      <div className="truncate text-sm text-muted">{lead?.detail}</div>
                    </div>
                    <span className="hidden text-xs text-muted sm:block">{r.reasons.length} in common</span>
                  </Link>
                </li>
              );
            })}
            {!next.length && <li className="py-6 text-sm text-muted">You&apos;ve started a conversation with every match.</li>}
          </ul>
        </section>

        <aside className="space-y-10">
          <section>
            <h2 className="title mb-3">Follow-ups due</h2>
            {due.length ? (
              <ul className="border-t border-line">
                {due.map((e) => { const p = personById(e.personId)!; return (
                  <li key={e.personId} className="border-b border-line py-3 text-sm">
                    <Link href={`/messages?person=${encodeURIComponent(p.id)}`} className="text-ink hover:text-accent">{p.name}, {p.startup.name}</Link>
                    <div className="text-xs text-warn">Due since {new Date(e.followUpOn!).toLocaleDateString([], { day: "numeric", month: "short" })}</div>
                  </li>); })}
              </ul>
            ) : <p className="border-t border-line pt-3 text-sm text-muted">Nothing due today.</p>}
          </section>

          <section>
            <h2 className="title mb-3">Recent activity</h2>
            {activity.length ? (
              <ul className="border-t border-line">
                {activity.map((a, i) => { const p = personById(a.personId); return (
                  <li key={i} className="border-b border-line py-3 text-sm">
                    <div><span className="font-medium">{a.stage}</span> <span className="text-muted">for</span> {p?.name}, {p?.startup.name}</div>
                    <div className="mt-0.5 text-xs text-muted">{new Date(a.at).toLocaleString([], { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}{a.note ? `. ${a.note}` : ""}</div>
                  </li>); })}
              </ul>
            ) : <p className="border-t border-line pt-3 text-sm text-muted">Nothing yet. Draft your first email from <Link href="/people" className="link">People</Link>.</p>}
          </section>
        </aside>
      </div>
    </div>
  );
}
