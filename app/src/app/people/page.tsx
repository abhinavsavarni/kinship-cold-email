"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Search, Sparkles } from "lucide-react";
import { useStore } from "@/lib/store";
import { PageHeader, ReasonChip, Initials, Empty } from "@/components/ui";
import { PersonDrawer } from "@/components/PersonDrawer";
import { useDrafter } from "@/lib/useDrafter";

const WEIGHTS_CITY = 5; // a shared city alone isn't a real connection

export default function PeoplePage() {
  const { ranked, selected, setSelected, pipeline } = useStore();
  const router = useRouter();
  const { draftMany, progress } = useDrafter();
  const [q, setQ] = useState("");
  const [sector, setSector] = useState("");
  const [city, setCity] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [onlyMatches, setOnlyMatches] = useState(true);

  const sectors = useMemo(() => [...new Set(ranked.flatMap((r) => r.person.startup.sectors))].sort(), [ranked]);
  const cities = useMemo(() => [...new Set(ranked.map((r) => r.person.startup.city))].sort(), [ranked]);
  const rows = ranked
    .map((r, i) => ({ ...r, rank: i + 1 }))
    .filter((r) => !onlyMatches || r.score > WEIGHTS_CITY)
    .filter((r) => !sector || r.person.startup.sectors.includes(sector))
    .filter((r) => !city || r.person.startup.city === city)
    .filter((r) => !q || `${r.person.name} ${r.person.startup.name} ${r.person.startup.sectors.join(" ")}`.toLowerCase().includes(q.toLowerCase()));

  const toggle = (id: string) => setSelected(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);
  const openRp = rows.find((r) => r.person.id === open) ?? ranked.find((r) => r.person.id === open);

  async function generate(ids: string[]) {
    await draftMany(ids);
    setSelected([]);
    router.push(`/messages?person=${encodeURIComponent(ids[0])}`);
  }

  if (!ranked.length) return <Empty title="Ranking founders for you…"><Loader2 className="mx-auto animate-spin" /></Empty>;

  return (
    <div>
      <PageHeader title="People" sub={`${ranked.filter((r) => r.score > WEIGHTS_CITY).length} founders with something in common with you, from ${new Set(ranked.map((r) => r.person.startup.id)).size} Indian startups`}>
        <button className="btn-primary" disabled={!selected.length || !!progress} onClick={() => generate(selected)}>
          {progress ? <><Loader2 size={15} className="animate-spin" /> Drafting {progress.done}/{progress.total}</> : <><Sparkles size={15} /> Generate emails{selected.length ? ` (${selected.length})` : ""}</>}
        </button>
      </PageHeader>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:w-64">
          <Search size={15} className="absolute left-3 top-2.5 text-muted" />
          <input className="input pl-9" placeholder="Search people, startups, sectors" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <select className="input w-auto" value={sector} onChange={(e) => setSector(e.target.value)} aria-label="Sector">
          <option value="">All sectors</option>{sectors.map((s) => <option key={s}>{s}</option>)}
        </select>
        <select className="input w-auto" value={city} onChange={(e) => setCity(e.target.value)} aria-label="City">
          <option value="">All cities</option>{cities.map((s) => <option key={s}>{s}</option>)}
        </select>
        <label className="flex items-center gap-1.5 text-sm text-muted"><input type="checkbox" checked={onlyMatches} onChange={(e) => setOnlyMatches(e.target.checked)} /> Only people with a connection</label>
        <button className="btn-ghost ml-auto" onClick={() => setSelected(rows.slice(0, 10).map((r) => r.person.id))}>Select top 10</button>
      </div>

      <div className="card overflow-x-auto">
        <table className="w-full min-w-[860px] text-sm">
          <thead className="border-b border-line text-left text-xs uppercase tracking-wide text-muted">
            <tr>
              <th className="w-10 px-4 py-3"><input type="checkbox" aria-label="Select all" checked={rows.length > 0 && rows.every((r) => selected.includes(r.person.id))}
                onChange={(e) => setSelected(e.target.checked ? rows.map((r) => r.person.id) : [])} /></th>
              <th className="px-2 py-3">#</th><th className="px-2 py-3">Person</th><th className="px-2 py-3">Startup</th>
              <th className="px-2 py-3">Connection</th><th className="px-2 py-3">Why they&apos;re relevant</th><th className="px-4 py-3 text-right">Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const p = r.person;
              const st = pipeline[p.id]?.stage;
              return (
                <tr key={p.id} onClick={() => setOpen(p.id)} className="cursor-pointer border-b border-line last:border-0 hover:bg-bg/70">
                  <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}><input type="checkbox" aria-label={`Select ${p.name}`} checked={selected.includes(p.id)} onChange={() => toggle(p.id)} /></td>
                  <td className="px-2 py-3 text-muted">{r.rank}</td>
                  <td className="px-2 py-3"><div className="flex items-center gap-2.5"><Initials name={p.name} size={30} /><div><div className="font-medium">{p.name}</div><div className="text-xs text-muted">{p.role}</div></div></div></td>
                  <td className="px-2 py-3"><div className="font-medium">{p.startup.name}</div><div className="text-xs text-muted">{p.startup.city} · {p.startup.sectors[0]}</div></td>
                  <td className="px-2 py-3"><div className="flex flex-wrap gap-1">{r.reasons.slice(0, 2).map((x) => <ReasonChip key={x.kind + x.label} r={x} />)}{r.reasons.length > 2 && <span className="text-xs text-muted">+{r.reasons.length - 2}</span>}</div></td>
                  <td className="max-w-xs px-2 py-3 text-xs text-ink/80">{r.reasons[0]?.detail ?? "—"}</td>
                  <td className="px-4 py-3 text-right">{st ? <span className="chip">{st}</span> : <span className="text-xs text-muted">—</span>}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!rows.length && <p className="p-8 text-center text-sm text-muted">No one matches these filters.</p>}
      </div>

      {openRp && <PersonDrawer rp={openRp} rank={ranked.findIndex((x) => x.person.id === open) + 1} onClose={() => setOpen(null)} onDraft={() => generate([openRp.person.id])} />}
    </div>
  );
}
