"use client";
import Link from "next/link";
import { CalendarClock, Download } from "lucide-react";
import { STAGE_ORDER, useStore } from "@/lib/store";
import { personById } from "@/lib/clientData";
import { Empty, Initials, PageHeader } from "@/components/ui";
import type { Stage } from "@/lib/types";

const STAGE_TINT: Record<Stage, string> = {
  "To contact": "bg-stone-100", Drafted: "bg-sky-50", Sent: "bg-indigo-50", Replied: "bg-amber-50", "Meeting booked": "bg-emerald-50", Closed: "bg-stone-100",
};

export default function PipelinePage() {
  const { pipeline, setStage, updateEntry } = useStore();
  const entries = Object.values(pipeline);
  const today = new Date().toISOString().slice(0, 10);

  function exportCsv() {
    const rows = [["Founder", "Startup", "Email", "Stage", "Last update", "Follow up on", "Note"]];
    for (const e of entries) {
      const p = personById(e.personId);
      rows.push([p?.name ?? e.personId, p?.startup.name ?? "", p?.email?.best.email ?? "", e.stage, e.history.at(-1)?.at ?? "", e.followUpOn ?? "", e.note ?? ""]);
    }
    const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = "kinship-outreach.csv";
    a.click();
  }

  if (!entries.length) return (<><PageHeader title="Pipeline" /><Empty title="Your relationship board is empty.">Draft an email to someone on the <Link className="text-accent underline" href="/people">People</Link> page to start.</Empty></>);

  return (
    <div>
      <PageHeader title="Pipeline" sub="Who you've contacted and what happened next. Change a stage when something happens.">
        <button className="btn-ghost" onClick={exportCsv}><Download size={15} /> Export CSV</button>
      </PageHeader>
      <div className="flex gap-3 overflow-x-auto pb-4">
        {STAGE_ORDER.map((stage) => {
          const col = entries.filter((e) => e.stage === stage);
          return (
            <div key={stage} className={`w-64 shrink-0 rounded-xl p-2.5 ${STAGE_TINT[stage]}`}>
              <div className="mb-2 flex items-center justify-between px-1 text-sm font-medium">{stage}<span className="text-xs text-muted">{col.length}</span></div>
              <div className="space-y-2">
                {col.map((e) => {
                  const p = personById(e.personId);
                  if (!p) return null;
                  const due = e.followUpOn && e.followUpOn <= today && (stage === "Sent");
                  return (
                    <div key={e.personId} className="card space-y-2 p-3 text-sm">
                      <Link href={`/messages?person=${encodeURIComponent(p.id)}`} className="flex items-center gap-2">
                        <Initials name={p.name} size={26} />
                        <div className="min-w-0"><div className="truncate font-medium">{p.name}</div><div className="truncate text-xs text-muted">{p.startup.name}</div></div>
                      </Link>
                      <select aria-label="Stage" className="input py-1 text-xs" value={e.stage} onChange={(ev) => setStage(e.personId, ev.target.value as Stage)}>
                        {STAGE_ORDER.map((s) => <option key={s}>{s}</option>)}
                      </select>
                      {e.followUpOn && stage === "Sent" && (
                        <label className={`flex items-center gap-1.5 text-xs ${due ? "font-medium text-warn" : "text-muted"}`}>
                          <CalendarClock size={13} /> {due ? "Follow up due" : "Follow up"}
                          <input type="date" className="ml-auto bg-transparent text-xs" value={e.followUpOn} onChange={(ev) => updateEntry(e.personId, { followUpOn: ev.target.value })} />
                        </label>
                      )}
                      <input className="input py-1 text-xs" placeholder="Add a note" value={e.note ?? ""} onChange={(ev) => updateEntry(e.personId, { note: ev.target.value })} />
                      <div className="text-[11px] text-muted">Updated {new Date(e.history.at(-1)?.at ?? Date.now()).toLocaleDateString()}</div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
