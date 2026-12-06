"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useStore } from "@/lib/store";
import { PageHeader, TagInput } from "@/components/ui";
import type { Profile } from "@/lib/types";

export default function ProfilePage() {
  const { profile, setProfile, reset } = useStore();
  const router = useRouter();
  const [p, setP] = useState<Profile | null>(profile);
  const [saved, setSaved] = useState(false);
  if (!p) return null;
  const up = (patch: Partial<Profile>) => { setP({ ...p, ...patch }); setSaved(false); };

  return (
    <div className="max-w-3xl">
      <PageHeader title="Profile" sub="Everything your rankings and emails are built from. Edit anything; rankings update on save.">
        <button className="btn-ghost" onClick={() => router.push("/onboarding")}>Re-upload CV</button>
        <button className="btn-ghost text-red-600" onClick={async () => { if (confirm("Delete your profile, drafts and pipeline from this browser?")) { await reset(); router.push("/onboarding"); } }}>Delete my data</button>
      </PageHeader>
      <div className="card space-y-4 p-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label className="label">Name</label><input className="input" value={p.name} onChange={(e) => up({ name: e.target.value })} /></div>
          <div><label className="label">Your email</label><input className="input" value={p.email} onChange={(e) => up({ email: e.target.value })} /></div>
        </div>
        <div><label className="label">How you introduce yourself</label><input className="input" value={p.headline} onChange={(e) => up({ headline: e.target.value })} /></div>
        <div><label className="label">Education</label><TagInput value={p.education} onChange={(v) => up({ education: v })} /></div>
        <div><label className="label">Companies</label><TagInput value={p.companies} onChange={(v) => up({ companies: v })} /></div>
        <div><label className="label">Skills</label><TagInput value={p.skills} onChange={(v) => up({ skills: v })} /></div>
        <div><label className="label">Sectors & interests</label><TagInput value={p.interests} onChange={(v) => up({ interests: v })} /></div>
        <div><label className="label">Cities</label><TagInput value={p.cities} onChange={(v) => up({ cities: v })} /></div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label className="label">Grew up in</label><input className="input" value={p.hometown} onChange={(e) => up({ hometown: e.target.value })} /></div>
          <div><label className="label">High school</label><input className="input" value={p.school} onChange={(e) => up({ school: e.target.value })} /></div>
        </div>
        <div><label className="label">Outside school or work</label><textarea className="input h-16" value={p.outside} onChange={(e) => up({ outside: e.target.value })} /></div>
        <div><label className="label">Looking for</label><textarea className="input h-16" value={p.goal} onChange={(e) => up({ goal: e.target.value })} /></div>
        <div className="flex items-center gap-3">
          <button className="btn-primary" onClick={async () => { await setProfile(p); setSaved(true); }}>Save</button>
          {saved && <span className="text-sm text-good">Saved. Rankings updated.</span>}
        </div>
      </div>
    </div>
  );
}
