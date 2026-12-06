"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Search } from "lucide-react";
import { useStore } from "@/lib/store";
import { PageHeader, ReasonChip, Initials, Empty, MatchKey, isStrong } from "@/components/ui";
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

  useEffect(() => { const o = new URLSearchParams(window.location.search).get("open"); if (o) setOpen(o); }, []);

  const sectors = useMemo(() => [...new Set(ranked.flatMap((r) => r.person.startup.sectors))].sort(), [ranked]);
  const cities = useMemo(() => [...new Set(ranked.map((r) => r.person.startup.city))].sort(), [ranked]);
  const rows = ranked
    .map((r, i) => ({ ...r, rank: i + 1 }))
    .filter((r) => !onlyMatches || r.score > WEIGHTS_CITY)
    .filter((r) => !sector || r.person.startup.sectors.includes(sector))
    .filter((r) => !city || r.person.startup.city === city)
    .filter((r) => !q || `${r.person.name} ${r.person.startup.name} ${r.person.startup.sectors.join(" ")}`.toLowerCase().includes(q.toLowerCase()));

  // Startups where you've already drafted or sent to someone: their co-founders are flagged, not suggested again.
  const contacted = new Map(Object.values(pipeline).filter((e) => e.stage !== "To contact").map((e) => [e.personId.split(":")[0], e.personId]));
  const toggle = (id: string) => setSelected(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);
  const openRp = ranked.find((r) => r.person.id === open);
  const matchCount = ranked.filter((r) => r.score > WEIGHTS_CITY).length;
  const strongCount = ranked.filter((r) => r.reasons.some(isStrong)).length;

  async function generate(ids: string[]) {
    await draftMany(ids);
    setSelected([]);
    router.push(`/messages?person=${encodeURIComponent(ids[0])}`);
  }

  if (!ranked.length) return <Empty title="Ranking founders for you"><Loader2 className="mx-auto animate-spin" /></Empty>;

  return (
    <div>
      <PageHeader title={`${matchCount} founders share something with you.`}
        sub={<>{strongCount
          ? `${strongCount} of them went to your college or worked where you did, which counts most. A shared sector, skill or city counts less.`
          : "None went to your college or worked where you did, so these are ranked by the sectors and skills you share."}{" "}
          Founders come from {new Set(ranked.map((r) => r.person.startup.id)).size} Indian startups, and every fact is sourced.</>}>
        <button className="btn-primary" disabled={!selected.length || !!progress} onClick={() => generate(selected)}>
          {progress ? <><Loader2 size={15} className="animate-spin" /> Drafting {progress.done} of {progress.total}</> : <>Draft emails{selected.length ? ` (${selected.length})` : ""}</>}
        </button>
      </PageHeader>

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:w-72">
          <Search size={15} className="absolute left-3 top-2.5 text-muted" aria-hidden />
          <input className="input pl-9" placeholder="Search founders, startups, sectors" aria-label="Search" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <select className="input w-auto" value={sector} onChange={(e) => setSector(e.target.value)} aria-label="Sector">
          <option value="">All sectors</option>{sectors.map((s) => <option key={s}>{s}</option>)}
        </select>
        <select className="input w-auto" value={city} onChange={(e) => setCity(e.target.value)} aria-label="City">
          <option value="">All cities</option>{cities.map((s) => <option key={s}>{s}</option>)}
        </select>
        <label className="ml-1 flex items-center gap-2 text-sm text-muted"><input type="checkbox" className="accent-[var(--accent)]" checked={onlyMatches} onChange={(e) => setOnlyMatches(e.target.checked)} /> Hide founders with only a city in common</label>
        <button className="btn-quiet ml-auto" onClick={() => setSelected(rows.slice(0, 10).map((r) => r.person.id))}>Select the top 10</button>
      </div>

      <div className="mb-2"><MatchKey /></div>
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[820px] text-sm">
          <thead className="border-b border-line text-left text-xs text-muted">
            <tr>
              <th className="w-10 py-3 pl-4 font-normal"><input type="checkbox" className="accent-[var(--accent)]" aria-label="Select all shown" checked={rows.length > 0 && rows.every((r) => selected.includes(r.person.id))}
                onChange={(e) => setSelected(e.target.checked ? rows.map((r) => r.person.id) : [])} /></th>
              <th className="w-10 px-2 py-3 font-normal">Rank</th>
              <th className="px-2 py-3 font-normal">Founder</th>
              <th className="px-2 py-3 font-normal">What you share</th>
              <th className="px-4 py-3 text-right font-normal">Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const p = r.person;
              const st = pipeline[p.id]?.stage;
              const lead = r.reasons.find(isStrong) ?? r.reasons[0];
              const sel = selected.includes(p.id);
              return (
                <tr key={p.id} onClick={() => setOpen(p.id)} className={`cursor-pointer border-b border-line align-top last:border-0 ${sel ? "bg-accent-soft/50" : "hover:bg-bg/60"}`}>
                  <td className="py-4 pl-4" onClick={(e) => e.stopPropagation()}><input type="checkbox" className="accent-[var(--accent)]" aria-label={`Select ${p.name}`} checked={sel} onChange={() => toggle(p.id)} /></td>
                  <td className="px-2 py-4 font-serif text-base text-muted">{r.rank}</td>
                  <td className="px-2 py-4">
                    <div className="flex items-center gap-3"><Initials name={p.name} size={34} />
                      <div><div className="font-medium text-ink">{p.name}</div><div className="text-xs text-muted">{p.role}, {p.startup.name} <span className="text-muted/80">({p.startup.city})</span></div></div>
                    </div>
                  </td>
                  <td className="px-2 py-4">
                    <div className={lead && isStrong(lead) ? "text-ink" : "text-muted"}>{lead?.detail ?? "Nothing specific"}</div>
                    {r.reasons.length > 0 && <div className="mt-1.5 flex flex-wrap gap-1">{r.reasons.slice(0, 4).map((x) => <ReasonChip key={x.kind + x.label} r={x} />)}{r.reasons.length > 4 && <span className="text-xs text-muted">and {r.reasons.length - 4} more</span>}</div>}
                  </td>
                  <td className="px-4 py-4 text-right text-xs">{st ? <span className="chip">{st}</span> : contacted.has(p.startup.id) ? <span className="text-muted">Already writing to {p.startup.name}</span> : <span className="text-muted">Not contacted</span>}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!rows.length && <p className="p-10 text-center text-sm text-muted">No founders match these filters. Clear the search or pick another sector.</p>}
      </div>

      {openRp && <PersonDrawer rp={openRp} rank={ranked.findIndex((x) => x.person.id === open) + 1} onClose={() => setOpen(null)} onDraft={() => generate([openRp.person.id])} />}
    </div>
  );
}
