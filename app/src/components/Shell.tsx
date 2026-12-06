"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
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

export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const { ready, profile, drafts } = useStore();
  const status = useStatus();
  const onboarding = path === "/" || path.startsWith("/onboarding");

  useEffect(() => {
    if (ready && !profile && !onboarding) router.replace("/onboarding");
  }, [ready, profile, onboarding, router]);

  if (onboarding) return <>{children}</>;

  const draftCount = Object.keys(drafts).length;

  return (
    <div className="min-h-screen">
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
          <div className="ml-auto hidden items-center gap-4 text-xs text-muted min-[1400px]:flex">
            <span title="Drafts are written on this computer. Nothing is sent to an AI service.">
              {status?.llm ? <>Writing with <span className="text-ink">{status.llm}</span> on this machine</> : "Writing from templates"}
            </span>
            <span className="h-3 w-px bg-line" />
            <span title="During the assignment, every send goes to your own inbox.">
              {status?.smtp ? <>Test sends go to <span className="text-ink">{status.testRecipient}</span></> : "Sends open in Gmail, addressed to you"}
            </span>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-[1240px] px-4 pb-20 pt-8 md:px-8 md:pt-10">{ready ? children : null}</main>
    </div>
  );
}
