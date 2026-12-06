import { startups } from "./data";
import { llmJson } from "./llm";
import {
  INDIAN_CITIES, KNOWN_COMPANIES, SECTOR_KEYWORDS, SKILL_WORDS,
  canonicalCity, canonicalSchools,
} from "./normalize";
import type { Profile } from "./types";

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const hasWord = (text: string, w: string) => new RegExp(`(^|[^A-Za-z0-9+])${esc(w)}($|[^A-Za-z0-9+])`, "i").test(text);

/** Founder employers + startup names + well-known companies: what we can match on. */
const COMPANY_VOCAB = [...new Set([
  ...KNOWN_COMPANIES,
  ...startups.map((s) => s.name),
  ...startups.flatMap((s) => s.founders.flatMap((f) => f.previous)),
])].filter((c) => c.length > 2);

/** Deterministic extraction: dictionaries + regexes. Always runs; the LLM only adds to it. */
export function extractRules(text: string): Partial<Profile> {
  const lines = text.split(/\n/).map((l) => l.trim()).filter(Boolean);
  const email = text.match(/[\w.+-]+@[\w-]+\.[\w.-]+/)?.[0] ?? "";
  const name = lines.find((l) => /^[A-Z][a-z]+( [A-Z][a-z]+){1,3}$/.test(l)) ?? lines[0]?.slice(0, 40) ?? "";

  const education = canonicalSchools(text);
  const companies = COMPANY_VOCAB.filter((c) => hasWord(text, c) && !education.some((e) => e.includes(c)));
  const skills = SKILL_WORDS.filter((s) => hasWord(text, s));
  const lower = text.toLowerCase();
  const interests = Object.entries(SECTOR_KEYWORDS)
    .filter(([, kws]) => kws.some((k) => hasWord(lower, k)))
    .map(([sector]) => sector);
  const cities = [...new Set(INDIAN_CITIES.filter((c) => hasWord(text, c)).map(canonicalCity))];

  const degree = text.match(/\b(B\.?Tech|B\.?E\.?|M\.?Tech|B\.?Sc|M\.?Sc|MBA|BBA|B\.?Com|Ph\.?D|Dual Degree)\b/i)?.[0];
  const branch = text.match(/(Computer Science|Electrical|Mechanical|Electronics|Civil|Chemical|Economics|Mathematics|Physics|Data Science)[\w &]*/i)?.[0]?.trim();
  const headline = [degree && branch ? `a ${degree} ${branch} student` : branch ? `a ${branch} student` : "a student",
    education[0] ? `at ${education[0]}` : ""].filter(Boolean).join(" ");

  return { name, email, education, companies, skills, interests, cities, headline };
}

type LlmFacts = {
  name?: string; headline?: string; education?: string[]; companies?: string[];
  skills?: string[]; interests?: string[]; cities?: string[];
};

const SYSTEM = `You extract facts from a CV for a cold-outreach tool. Return ONLY JSON with keys:
name (string), headline (string, e.g. "a final-year Computer Science student at IIT Bombay"),
education (array of institution names), companies (array of employers/internship companies, no schools),
skills (array, max 12), interests (array of industries/topics the person cares about, max 8),
cities (array of Indian cities they lived/worked in).
Only include facts literally present in the CV. Never invent anything.`;

const uniq = (a: string[]) => {
  const seen = new Set<string>();
  return a.filter((x) => { const k = x.toLowerCase().trim(); if (!k || seen.has(k)) return false; seen.add(k); return true; });
};

/** Rules first, then let the local LLM add what the dictionaries missed (kept only if grounded in the text). */
export async function extractProfile(text: string): Promise<{ facts: Partial<Profile>; usedLlm: boolean }> {
  const rules = extractRules(text);
  const llm = await llmJson<LlmFacts>(SYSTEM, text.slice(0, 6000));
  if (!llm) return { facts: rules, usedLlm: false };

  const lower = text.toLowerCase();
  // Grounding check: keep an LLM fact only if its main word actually appears in the CV text.
  const grounded = (s: unknown): s is string =>
    typeof s === "string" && s.length > 1 && s.length < 80 &&
    s.toLowerCase().split(/[\s,()]+/).filter((w) => w.length > 2).some((w) => lower.includes(w));
  const arr = (x: unknown) => (Array.isArray(x) ? x.filter(grounded) : []);

  const education = uniq([...(rules.education ?? []), ...canonicalSchools(arr(llm.education).join(" | "))]);
  return {
    usedLlm: true,
    facts: {
      ...rules,
      name: rules.name || (grounded(llm.name) ? llm.name : ""),
      // Prefer the rule-built "a B.Tech CS student at IIT X" headline; use the model's only if rules found no school.
      headline: rules.education?.length || typeof llm.headline !== "string" || llm.headline.length > 120 ? rules.headline : llm.headline.replace(/^I am |^I'm /i, ""),
      education,
      companies: uniq([...(rules.companies ?? []), ...arr(llm.companies)]).filter((c) => !education.some((e) => e.toLowerCase() === c.toLowerCase())).slice(0, 12),
      skills: uniq([...(rules.skills ?? []), ...arr(llm.skills)]).slice(0, 16),
      interests: uniq([...(rules.interests ?? []), ...arr(llm.interests)]).slice(0, 10),
      cities: uniq([...(rules.cities ?? []), ...arr(llm.cities).map(canonicalCity)]),
    },
  };
}
