"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { LayoutDashboard, Users, Mail, KanbanSquare, UserRound, Cpu, Send, Sparkles } from "lucide-react";
import { useStore } from "@/lib/store";

const NAV = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/people", label: "People", icon: Users },
  { href: "/messages", label: "Messages", icon: Mail },
  { href: "/pipeline", label: "Pipeline", icon: KanbanSquare },
  { href: "/profile", label: "Profile", icon: UserRound },
];

type Status = { llm: string | null; smtp: boolean; testRecipient: string | null };

export function useStatus() {
  const [s, setS] = useState<Status | null>(null);
  useEffect(() => { fetch("/api/status").then((r) => r.json()).then(setS).catch(() => {}); }, []);
  return s;
}

export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const { ready, profile, pipeline, drafts } = useStore();
  const status = useStatus();
  const onboarding = path === "/" || path.startsWith("/onboarding");

  useEffect(() => {
    if (ready && !profile && !onboarding) router.replace("/onboarding");
  }, [ready, profile, onboarding, router]);

  if (onboarding) return <>{children}</>;

  const entries = Object.values(pipeline);
  const counts = {
    draft: Object.keys(drafts).length,
    sent: entries.filter((e) => ["Sent", "Replied", "Meeting booked", "Closed"].includes(e.stage)).length,
    replied: entries.filter((e) => ["Replied", "Meeting booked"].includes(e.stage)).length,
  };

  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-line bg-panel px-3 py-5 md:flex">
        <Link href="/dashboard" className="mb-6 flex items-center gap-2 px-2 text-lg font-semibold tracking-tight">
          <span className="grid h-7 w-7 place-items-center rounded-lg bg-accent text-white"><Sparkles size={15} /></span>
          Kinship
        </Link>
        <nav className="space-y-0.5">
          {NAV.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href}
              className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm ${path.startsWith(href) ? "bg-accent-soft font-medium text-accent" : "text-ink/80 hover:bg-bg"}`}>
              <Icon size={16} /> {label}
            </Link>
          ))}
        </nav>
        <div className="mt-6 space-y-1.5 border-t border-line px-2.5 pt-4 text-xs text-muted">
          <div className="flex justify-between"><span>Drafted</span><span className="font-medium text-ink">{counts.draft}</span></div>
          <div className="flex justify-between"><span>Contacted</span><span className="font-medium text-ink">{counts.sent}</span></div>
          <div className="flex justify-between"><span>Replied</span><span className="font-medium text-ink">{counts.replied}</span></div>
        </div>
        <div className="mt-auto space-y-2 rounded-lg bg-bg p-3 text-xs text-muted">
          <div className="flex items-center gap-1.5"><Cpu size={13} />
            {status?.llm ? <span>AI: <b className="text-ink">{status.llm}</b> (local)</span> : <span>AI: template mode</span>}
          </div>
          <div className="flex items-center gap-1.5"><Send size={13} />
            {status?.smtp ? <span>Test send to <b className="text-ink">{status.testRecipient}</b></span> : <span>Send: Gmail compose</span>}
          </div>
          {profile && <div className="truncate pt-1 text-ink">{profile.name}</div>}
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <nav className="flex gap-1 overflow-x-auto border-b border-line bg-panel px-3 py-2 md:hidden">
          {NAV.map(({ href, label }) => (
            <Link key={href} href={href} className={`whitespace-nowrap rounded-md px-2.5 py-1 text-sm ${path.startsWith(href) ? "bg-accent-soft text-accent" : "text-muted"}`}>{label}</Link>
          ))}
        </nav>
        <main className="min-w-0 flex-1 px-4 py-6 md:px-8">{ready ? children : null}</main>
      </div>
    </div>
  );
}
