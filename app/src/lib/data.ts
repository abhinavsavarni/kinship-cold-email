import startupsJson from "../../data/startups.json";
import emailsJson from "../../data/founder-emails.json";
import type { EmailInfo, Person, Startup } from "./types";

export const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

export const startups = startupsJson as Startup[];

type EmailRow = EmailInfo & { startupId: string; founder: string };
const emailIndex = new Map<string, EmailInfo>();
for (const r of (emailsJson as { results: EmailRow[] }).results) {
  emailIndex.set(`${r.startupId}:${slug(r.founder)}`, r);
}

export const people: Person[] = startups.flatMap((s) =>
  s.founders.map((f) => {
    const id = `${s.id}:${slug(f.name)}`;
    return { ...f, id, startup: s, email: emailIndex.get(id) ?? null };
  }),
);

export const personById = (id: string) => people.find((p) => p.id === id);

export const allSectors = [...new Set(startups.flatMap((s) => s.sectors))].sort();
