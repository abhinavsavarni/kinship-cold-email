"use client";
import Link from "next/link";
import { Download } from "lucide-react";
import { STAGE_ORDER, useStore } from "@/lib/store";
import { personById } from "@/lib/clientData";
import { Empty, PageHeader, emailLabel } from "@/components/ui";
import type { Stage } from "@/lib/types";

export default function PipelinePage() {
  const { pipeline, setStage, updateEntry } = useStore();
  const entries = Object.values(pipeline);
  const today = new Date().toISOString().slice(0, 10);
  const due = entries.filter((e) => e.stage === "Sent" && e.followUpOn && e.followUpOn <= today).length;

  function exportCsv() {
    const rows = [["Founder", "Startup", "Email", "Email status", "Stage", "Last update", "Follow up on", "Note"]];
    for (const e of entries) {
      const p = personById(e.personId);
      rows.push([p?.name ?? e.personId, p?.startup.name ?? "", p?.email?.best.email ?? "", p?.email ? emailLabel(p.email.best) : "", e.stage, e.history.at(-1)?.at ?? "", e.followUpOn ?? "", e.note ?? ""]);
    }
    const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = "kinship-outreach.csv";
    a.click();
  }

  if (!entries.length) return (<><PageHeader title="No conversations yet." /><Empty title="Draft your first email to start the board.">Pick founders on <Link className="link" href="/people">People</Link>. Each one you draft, send or hear back from shows up here.</Empty></>);

  return (
    <div>
      <PageHeader title={`${entries.length} conversations, ${due ? `${due} waiting on a follow-up.` : "none waiting on you."}`}
        sub="Move a card when something happens. Sending sets a follow-up 5 days out, which you can change.">
        <button className="btn-ghost" onClick={exportCsv}><Download size={14} /> Export CSV</button>
      </PageHeader>
      <ol className="flex overflow-x-auto border-y border-line">
        {STAGE_ORDER.map((stage, i) => {
          const col = entries.filter((e) => e.stage === stage);
          return (
            <li key={stage} className="w-[248px] shrink-0 border-l border-line px-3 pb-6 pt-4 first:border-l-0 first:pl-0">
              <div className="mb-4 flex items-baseline gap-2">
                <span className="font-serif text-lg text-muted">{i + 1}</span>
                <span className="font-medium">{stage}</span>
                <span className="ml-auto text-xs text-muted">{col.length}</span>
              </div>
              <div className="space-y-2.5">
                {col.map((e) => {
                  const p = personById(e.personId);
                  if (!p) return null;
                  const isDue = stage === "Sent" && e.followUpOn && e.followUpOn <= today;
                  return (
                    <div key={e.personId} className={`card space-y-2.5 p-3 text-sm ${isDue ? "border-warn/50" : ""}`}>
                      <Link href={`/messages?person=${encodeURIComponent(p.id)}`} className="block hover:text-accent">
                        <div className="truncate font-medium">{p.name}</div>
                        <div className="truncate text-xs text-muted">{p.role}, {p.startup.name}</div>
                      </Link>
                      <select aria-label={`Stage for ${p.name}`} className="input py-1 text-xs" value={e.stage} onChange={(ev) => setStage(e.personId, ev.target.value as Stage)}>
                        {STAGE_ORDER.map((s) => <option key={s}>{s}</option>)}
                      </select>
                      {e.followUpOn && stage === "Sent" && (
                        <label className={`flex items-center justify-between gap-2 text-xs ${isDue ? "font-medium text-warn" : "text-muted"}`}>
                          {isDue ? "Follow up now" : "Follow up on"}
                          <input type="date" className="bg-transparent text-xs" value={e.followUpOn} onChange={(ev) => updateEntry(e.personId, { followUpOn: ev.target.value })} />
                        </label>
                      )}
                      <input className="input py-1 text-xs" aria-label={`Note for ${p.name}`} placeholder="Add a note" value={e.note ?? ""} onChange={(ev) => updateEntry(e.personId, { note: ev.target.value })} />
                      <div className="text-[11px] text-muted">Updated {new Date(e.history.at(-1)?.at ?? Date.now()).toLocaleDateString([], { day: "numeric", month: "short" })}</div>
                    </div>
                  );
                })}
                {!col.length && <p className="text-xs text-muted/80">Empty</p>}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
