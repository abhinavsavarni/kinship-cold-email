import { people } from "./data";
import { SECTOR_KEYWORDS, SKILL_SECTOR, canonicalCity, canonicalCompany, canonicalSchools, norm, schoolFamily } from "./normalize";
import type { MatchReason, Person, Profile, RankedPerson } from "./types";

/**
 * Transparent commonality scoring. Each signal has a fixed weight; the score is the sum,
 * and every point is backed by a human-readable reason that the email may cite.
 * Strong, personal signals (same college, same employer) dominate weak ones (sector, city).
 */
export const WEIGHTS = {
  school: 40,        // studied at the same institution
  company: 35,       // worked at the same company
  alumni: 30,        // user worked/interned at this founder's startup
  school_family: 12, // e.g. both IIT, different campuses
  sector: 10,        // per matching sector the user is interested in (max 2)
  skill: 6,          // user's skills fit the startup's domain
  city: 5,           // same city
} as const;

export const sameCompany = (a: string, b: string) => {
  const x = norm(canonicalCompany(a)), y = norm(canonicalCompany(b));
  if (!x || !y) return false;
  return x === y || (x.length > 3 && y.length > 3 && (x.startsWith(y + " ") || y.startsWith(x + " ")));
};

function userInterestSectors(p: Profile): Set<string> {
  const text = norm([...p.interests, p.goal, p.outside].join(" | "));
  const out = new Set<string>();
  for (const [sector, kws] of Object.entries(SECTOR_KEYWORDS)) {
    if (p.interests.some((i) => norm(i) === norm(sector)) || kws.some((k) => ` ${text} `.includes(` ${norm(k)} `))) out.add(sector);
  }
  return out;
}

export function scorePerson(profile: Profile, person: Person, interestSectors = userInterestSectors(profile)): RankedPerson {
  const reasons: MatchReason[] = [];
  const first = person.name.split(" ")[0];

  // 1. Education
  const theirSchools = canonicalSchools(person.education.join(" | "));
  const userSchools = profile.education.flatMap((e) => canonicalSchools(e).length ? canonicalSchools(e) : [e]);
  const sharedSchool = userSchools.find((s) => theirSchools.includes(s));
  if (sharedSchool) {
    reasons.push({ kind: "school", label: sharedSchool, detail: `You and ${first} both studied at ${sharedSchool}`, weight: WEIGHTS.school });
  } else {
    const fam = userSchools.map(schoolFamily).find((f) => f && theirSchools.some((t) => schoolFamily(t) === f));
    if (fam) {
      const theirs = theirSchools.find((t) => schoolFamily(t) === fam)!;
      const yours = userSchools.find((u) => schoolFamily(u) === fam)!;
      reasons.push({ kind: "school_family", label: fam, detail: `Fellow ${fam} alum: ${first} is from ${theirs}, you're from ${yours}`, weight: WEIGHTS.school_family });
    }
  }

  // 2. Work history
  const alumni = profile.companies.find((c) => sameCompany(c, person.startup.name));
  if (alumni) reasons.push({ kind: "alumni", label: `Ex-${person.startup.name}`, detail: `You've worked at ${person.startup.name}, which ${first} co-founded`, weight: WEIGHTS.alumni });
  for (const c of profile.companies) {
    const hit = person.previous.find((p) => sameCompany(c, p));
    if (hit) reasons.push({ kind: "company", label: hit, detail: `You've both worked at ${hit}`, weight: WEIGHTS.company });
  }

  // 3. Sector interest
  const sectorHits = person.startup.sectors.filter((s) => interestSectors.has(s)).slice(0, 2);
  for (const s of sectorHits) reasons.push({ kind: "sector", label: s, detail: `You're interested in ${s}, which is what ${person.startup.name} builds`, weight: WEIGHTS.sector });

  // 4. Skills that fit the domain. We have no skills data for founders, so this comes only from a
  // sector -> skill mapping: it's described as a fit with the company, never as something you share.
  const skillFit = person.startup.sectors.flatMap((s) => (SKILL_SECTOR[s] ?? []).filter((k) => profile.skills.some((u) => norm(u) === norm(k))));
  if (skillFit.length) reasons.push({ kind: "skill", label: skillFit[0], detail: `Your ${[...new Set(skillFit)].slice(0, 2).join(" and ")} work fits ${person.startup.name}`, weight: WEIGHTS.skill });

  // 5. City
  const cities = person.startup.city.split("/").map((c) => canonicalCity(c.trim()));
  const city = profile.cities.map(canonicalCity).find((c) => cities.includes(c));
  if (city) reasons.push({ kind: "city", label: city, detail: `You're both in ${city}`, weight: WEIGHTS.city });

  reasons.sort((a, b) => b.weight - a.weight);
  return { person, score: reasons.reduce((s, r) => s + r.weight, 0), reasons };
}

const STRONG_KINDS = new Set<MatchReason["kind"]>(["school", "company", "alumni"]);
const strongCount = (r: RankedPerson) => r.reasons.filter((x) => STRONG_KINDS.has(x.kind)).length;
const hasPublished = (r: RankedPerson) => (r.person.email?.best.status === "published" ? 1 : 0);
const isCeo = (r: RankedPerson) => (/\bCEO\b/.test(r.person.role) ? 1 : 0);

/**
 * Score first (weights above are unchanged). Co-founders often tie, so ties break the same way every
 * time: more strong reasons, then a published email, then the CEO, then startup and founder name.
 */
export function compareRanked(a: RankedPerson, b: RankedPerson) {
  return b.score - a.score
    || strongCount(b) - strongCount(a)
    || hasPublished(b) - hasPublished(a)
    || isCeo(b) - isCeo(a)
    || a.person.startup.name.localeCompare(b.person.startup.name)
    || a.person.name.localeCompare(b.person.name);
}

export function rankPeople(profile: Profile): RankedPerson[] {
  const sectors = userInterestSectors(profile);
  return people.map((p) => scorePerson(profile, p, sectors)).sort(compareRanked);
}
