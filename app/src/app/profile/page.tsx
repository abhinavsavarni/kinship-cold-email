"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useStore } from "@/lib/store";
import { PageHeader, TagInput } from "@/components/ui";
import type { Profile } from "@/lib/types";

function Group({ title, note, children }: { title: string; note: string; children: React.ReactNode }) {
  return (
    <section className="grid gap-6 border-t border-line py-8 md:grid-cols-[260px_1fr]">
      <div>
        <h2 className="font-serif text-[1.2rem]">{title}</h2>
        <p className="mt-1.5 text-sm leading-relaxed text-muted">{note}</p>
      </div>
      <div className="space-y-5">{children}</div>
    </section>
  );
}

export default function ProfilePage() {
  const { profile, setProfile, reset } = useStore();
  const router = useRouter();
  const [p, setP] = useState<Profile | null>(profile);
  const [saved, setSaved] = useState(false);
  if (!p) return null;
  const up = (patch: Partial<Profile>) => { setP({ ...p, ...patch }); setSaved(false); };

  return (
    <div className="max-w-4xl">
      <PageHeader title="Everything Kinship knows about you."
        sub="Rankings and emails are built only from this page. Change anything, then save to re-rank.">
        <button className="btn-ghost" onClick={() => router.push("/onboarding")}>Upload a new CV</button>
      </PageHeader>

      <Group title="How you introduce yourself" note="The opening line of every email.">
        <div className="grid gap-5 sm:grid-cols-2">
          <div><label className="label" htmlFor="name">Name</label><input id="name" className="input" value={p.name} onChange={(e) => up({ name: e.target.value })} /></div>
          <div><label className="label" htmlFor="email">Your email</label><input id="email" className="input" value={p.email} onChange={(e) => up({ email: e.target.value })} /><p className="hint">Gmail drafts are addressed here during the assignment.</p></div>
        </div>
        <div><label className="label" htmlFor="headline">Introduction</label><input id="headline" className="input" value={p.headline} onChange={(e) => up({ headline: e.target.value })} />
          <p className="mt-2 font-serif text-[1.02rem] text-muted">&ldquo;I&apos;m {p.name || "your name"}, {p.headline || "…"}.&rdquo;</p></div>
      </Group>

      <Group title="What you can share with a founder" note="Colleges and companies count most in the ranking. Sectors, skills and cities count less.">
        <div><label className="label" htmlFor="edu">Colleges</label><TagInput id="edu" value={p.education} onChange={(v) => up({ education: v })} /></div>
        <div><label className="label" htmlFor="co">Companies, including internships</label><TagInput id="co" value={p.companies} onChange={(v) => up({ companies: v })} /></div>
        <div><label className="label" htmlFor="sk">Skills</label><TagInput id="sk" value={p.skills} onChange={(v) => up({ skills: v })} /></div>
        <div><label className="label" htmlFor="in">Sectors you care about</label><TagInput id="in" value={p.interests} onChange={(v) => up({ interests: v })} /></div>
        <div><label className="label" htmlFor="ci">Cities</label><TagInput id="ci" value={p.cities} onChange={(v) => up({ cities: v })} /></div>
      </Group>

      <Group title="What your CV doesn't say" note="Often the better opener. Only used when it's true for both of you.">
        <div className="grid gap-5 sm:grid-cols-2">
          <div><label className="label" htmlFor="home">Grew up in</label><input id="home" className="input" value={p.hometown} onChange={(e) => up({ hometown: e.target.value })} /></div>
          <div><label className="label" htmlFor="school">High school</label><input id="school" className="input" value={p.school} onChange={(e) => up({ school: e.target.value })} /></div>
        </div>
        <div><label className="label" htmlFor="out">Outside school or work</label><textarea id="out" className="input h-20" value={p.outside} onChange={(e) => up({ outside: e.target.value })} /></div>
        <div><label className="label" htmlFor="goal">What you&apos;re looking for</label><textarea id="goal" className="input h-20" value={p.goal} onChange={(e) => up({ goal: e.target.value })} /></div>
      </Group>

      <div className="sticky bottom-0 flex items-center gap-3 border-t border-line bg-bg/95 py-4 backdrop-blur">
        <button className="btn-primary" onClick={async () => { await setProfile(p); setSaved(true); }}>Save and re-rank</button>
        {saved && <span role="status" className="text-sm text-good">Saved. Rankings are up to date.</span>}
        <button className="btn-quiet ml-auto text-red-700 hover:text-red-800" onClick={async () => { if (confirm("Delete your profile, CV, drafts and pipeline from this browser? This can't be undone.")) { await reset(); router.push("/onboarding"); } }}>Delete my data</button>
      </div>
    </div>
  );
}
