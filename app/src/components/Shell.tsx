"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { useStore } from "@/lib/store";

const NAV = [
  { href: "/dashboard", label: "Overview" },
  { href: "/people", label: "People" },
  { href: "/messages", label: "Messages" },
  { href: "/pipeline", label: "Pipeline" },
  { href: "/profile", label: "Profile" },
];

type Status = { llm: string | null; smtp: boolean; testRecipient: string | null };

export function useStatus() {
  const [s, setS] = useState<Status | null>(null);
  useEffect(() => { fetch("/api/status").then((r) => r.json()).then(setS).catch(() => {}); }, []);
  return s;
}

export function Wordmark() {
  return <Link href="/dashboard" className="font-serif text-[1.45rem] leading-none text-ink">Kinship</Link>;
}

/** Thin line shown on every page while the demo profile is loaded. Dismissing hides it for this browser session. */
function DemoBanner() {
  const [hidden, setHidden] = useState(true);
  useEffect(() => { setHidden(sessionStorage.getItem("kinship:demo-banner") === "off"); }, []);
  if (hidden) return null;
  return (
    <div role="region" aria-label="Demo notice" className="border-b border-line bg-panel text-[13px] text-muted">
      <div className="mx-auto flex max-w-[1240px] items-center gap-3 px-4 py-1.5 md:px-8">
        <p className="flex-1">You&apos;re viewing a demo profile with example drafts. <Link href="/onboarding" className="link">Upload your own CV</Link></p>
        <button type="button" aria-label="Dismiss demo notice" className="text-muted hover:text-ink"
          onClick={() => { sessionStorage.setItem("kinship:demo-banner", "off"); setHidden(true); }}><X size={14} /></button>
      </div>
    </div>
  );
}

export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const { ready, profile, drafts, demo } = useStore();
  const onboarding = path === "/" || path.startsWith("/onboarding");

  useEffect(() => {
    if (ready && !profile && !onboarding) router.replace("/onboarding");
  }, [ready, profile, onboarding, router]);

  if (onboarding) return <>{children}</>;

  const draftCount = Object.keys(drafts).length;

  return (
    <div className="min-h-screen">
      {demo && <DemoBanner />}
      <header className="sticky top-0 z-30 border-b border-line bg-bg/92 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-[1240px] items-center gap-5 px-4 md:gap-8 md:px-8">
          <Wordmark />
          <nav className="-mb-px flex h-full gap-5 overflow-x-auto text-sm [scrollbar-width:none]">
            {NAV.map(({ href, label }) => {
              const on = path.startsWith(href);
              return (
                <Link key={href} href={href} aria-current={on ? "page" : undefined}
                  className={`flex items-center gap-1.5 whitespace-nowrap border-b-2 ${on ? "border-accent font-medium text-ink" : "border-transparent text-muted hover:text-ink"}`}>
                  {label}
                  {href === "/messages" && draftCount > 0 && <span className="rounded-[4px] bg-wash px-1 text-[11px] text-muted">{draftCount}</span>}
                </Link>
              );
            })}
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-[1240px] px-4 pb-20 pt-8 md:px-8 md:pt-10">{ready ? children : null}</main>
    </div>
  );
}
