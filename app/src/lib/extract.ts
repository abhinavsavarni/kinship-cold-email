import { startups } from "./data";
import { llmJson } from "./llm";
import {
  CS_FUNDAMENTALS, INDIAN_CITIES, KNOWN_COMPANIES, ROLE_WORDS, SECTOR_KEYWORDS, SKILL_WORDS,
  canonicalCity, canonicalSchools, cleanHeadline, isGenericSkill, isSuspiciousName, titleCase,
} from "./normalize";
import type { Profile } from "./types";

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const wordRe = (w: string, flags = "i") => new RegExp(`(^|[^A-Za-z0-9+])${esc(w)}($|[^A-Za-z0-9+])`, flags);
const hasWord = (text: string, w: string) => wordRe(w).test(text);
/** Single words ("Go", "Spring", "Pune") are matched case-sensitively so "to go" or "spring 2024" don't count. */
const hasTerm = (text: string, w: string) => wordRe(w, /\s/.test(w) ? "i" : "").test(text);
const indexOfTerm = (text: string, w: string) => { const m = wordRe(w, /\s/.test(w) ? "i" : "").exec(text); return m ? m.index : Infinity; };

const uniq = (a: string[]) => {
  const seen = new Set<string>();
  return a.filter((x) => { const k = x.toLowerCase().trim(); if (!k || seen.has(k)) return false; seen.add(k); return true; });
};

/** Founder employers + startup names + well-known companies: what we can match on. */
const COMPANY_VOCAB = [...new Set([
  ...KNOWN_COMPANIES,
  ...startups.map((s) => s.name),
  ...startups.flatMap((s) => s.founders.flatMap((f) => f.previous)),
])].filter((c) => c.length > 2);

// ---------------------------------------------------------------------------------------------
// Sections

export type Section = "header" | "summary" | "skills" | "experience" | "projects" | "education" | "certifications" | "interests" | "achievements";

const HEADINGS: [Section, RegExp][] = [
  ["summary", /^(professional |profile |career )?(summary|profile|objective|about( me)?)$/],
  ["skills", /^((technical|core|key|relevant) )?(skills|skill set|skills (&|and) (tools|technologies|interests)|tech stack|technologies)$/],
  ["experience", /^((work|professional|industry|relevant|internship) )?(experience|experiences|work history|employment( history)?|internships?)$/],
  ["projects", /^((personal|academic|selected|key|major|side) )?projects$/],
  ["education", /^(education|academics|academic (background|details|qualifications?)|educational qualifications?|qualifications?)$/],
  ["certifications", /^(certifications?|certificates?|courses|online courses|coursework|trainings?|licen[cs]es? (&|and) certifications?|certifications? (&|and) (courses|trainings?))$/],
  ["interests", /^((activities|hobbies) (&|and) )?interests$|^hobbies$/],
  ["achievements", /^(achievements|awards|honou?rs|awards (&|and) (achievements|honou?rs)|honou?rs (&|and) awards|activities|extra-?curricular( activities)?s?|positions? of responsibility|leadership|volunteering|publications|languages)$/],
];

export function headingOf(line: string): Section | null {
  const h = line.toLowerCase().replace(/[:\-–—_|•]+\s*$/, "").replace(/\s+/g, " ").trim();
  if (!h || h.length > 45) return null;
  return HEADINGS.find(([, re]) => re.test(h))?.[0] ?? null;
}

/** Strip emails and URLs (linkedin.com/in/…, github.com/…) so "LinkedIn" never looks like an employer. */
export function stripLinks(text: string): string {
  return text
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, " ")
    .replace(/\b(?:https?:\/\/|www\.)\S+/gi, " ")
    .replace(/\b[\w-]+(?:\.[\w-]+)*\.(?:com|in|io|ai|dev|org|net|co|me|app|so|xyz|tech|edu|page|site)\/\S*/gi, " ")
    .replace(/[ \t]+/g, " ");
}

export function splitSections(text: string): Record<Section, string[]> {
  const out = Object.fromEntries(HEADINGS.map(([s]) => [s, [] as string[]]).concat([["header", []]])) as Record<Section, string[]>;
  let cur: Section = "header";
  for (const raw of text.split(/\n/)) {
    const l = raw.trim();
    if (!l) continue;
    const h = headingOf(l);
    if (h) { cur = h; continue; }
    out[cur].push(l);
  }
  return out;
}

// ---------------------------------------------------------------------------------------------
// Name

function pickName(header: string[]): string {
  for (const l of header.slice(0, 3)) {
    // The contact line (email, phone, links) ends the name block.
    if (/@|\d{3}|\||https?:|www\.|linkedin|github/i.test(l)) break;
    const clean = l.replace(/[^\p{L} .'-]/gu, "").replace(/\s+/g, " ").trim();
    if (!/^\p{L}[\p{L}.'-]*( \p{L}[\p{L}.'-]*){1,3}$/u.test(clean)) continue;
    if (isSuspiciousName(clean)) continue;
    return titleCase(clean);
  }
  return "";
}

// ---------------------------------------------------------------------------------------------
// Experience -> companies

const BULLET = /^[•●▪◦‣*·\-–]\s*/;
const MONTHS = "jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec|january|february|march|april|june|july|august|september|october|november|december";
const DATE_RE = new RegExp(`\\b((${MONTHS})\\.?\\s*)?(19|20)\\d{2}\\b|\\b(present|current|now|ongoing|till date)\\b|\\b(${MONTHS})\\b`, "gi");
const WORK_MODE = /\b(remote|hybrid|on-?site|in-?office|wfh|work from home|full[- ]time|part[- ]time|contract|freelance)\b/gi;
const isCity = (s: string) => INDIAN_CITIES.some((c) => c.toLowerCase() === s.toLowerCase().trim()) || /^(india|usa|uk|remote)$/i.test(s.trim());

/** "Air Drawg Labs Remote" -> "Air Drawg Labs"; "Razorpay, Bengaluru (May 2024 – Jul 2024)" -> "Razorpay". */
function orgFrom(line: string): string | null {
  const s = line.split(/:\s/)[0].replace(/\([^)]*\)?/g, " ").replace(/\(.*$/, " ");
  const segs = s.split(/\s+[—–|@]\s+|\s+-\s+|\s+at\s+|,\s*|\s{2,}/).map((x) =>
    x.replace(DATE_RE, " ").replace(WORK_MODE, " ").replace(/[–—-]\s*$/, "").replace(/\s+/g, " ").trim());
  for (let seg of segs) {
    // drop a trailing city ("Chitkara University Chandigarh", "Acme Labs Bengaluru")
    for (const c of INDIAN_CITIES) seg = seg.replace(new RegExp(`\\s+${esc(c)}$`), "");
    seg = seg.replace(/[\s,;|–—-]+$/, "").trim();
    if (!seg || isCity(seg) || ROLE_WORDS.test(seg) || headingOf(seg)) continue;
    if (!/^[A-Z0-9]/.test(seg) || seg.length < 2 || seg.length > 60 || seg.split(" ").length > 6) continue;
    return seg;
  }
  return null;
}

/** Employers named in the Experience section: the first line(s) of each entry, plus known companies. */
function experienceCompanies(lines: string[]): string[] {
  const found: string[] = [];
  let newEntry = true; // the first line of the section starts an entry
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (BULLET.test(l) || /^[a-z(,;]/.test(l)) { newEntry = /[.!?)]$/.test(l); continue; }
    if (!newEntry) { newEntry = /[.!?]$/.test(l); continue; }
    // An entry header is one or two lines: "Company  Location" / "Role  Dates", in either order.
    const pair = [l, lines[i + 1] && !BULLET.test(lines[i + 1]) && !/^[a-z]/.test(lines[i + 1]) ? lines[i + 1] : ""].filter(Boolean);
    const orgLine = pair.find((x) => !ROLE_WORDS.test(x.split(/[(:]/)[0]));
    const org = (orgLine && orgFrom(orgLine)) ?? pair.map(orgFrom).find(Boolean);
    if (org) found.push(org);
    if (pair.length === 2) i++;
    newEntry = /[.!?]$/.test(pair[pair.length - 1]);
  }
  const text = lines.join("\n");
  const known = COMPANY_VOCAB.filter((c) => hasTerm(text, c));
  const all = uniq([...found, ...known]).filter((c, _, a) => !a.some((o) => o !== c && o.toLowerCase().includes(c.toLowerCase()) && found.includes(o) && !found.includes(c)));
  return all.sort((a, b) => indexOfTerm(text, a) - indexOfTerm(text, b));
}

// ---------------------------------------------------------------------------------------------
// Education -> institutions, headline

const HIGH_SCHOOL = /\b(class\s*(x|xii|10|12)(th)?|cbse|icse|isc|hsc|ssc|higher secondary|senior secondary|secondary school|high school|public school|vidyalaya|10th|12th|matriculation|intermediate)\b/i;
const INSTITUTION = /((?:[A-Z][\w.'&-]*\s+){0,5}(?:University|College|Institute|Academy|Vidyapeeth|Vidyapith)(?:\s+of\s+[A-Z][\w.&]*(?:\s+(?:and\s+|&\s+)?[A-Z][\w.&]*)*)?)/;

function institutionsFrom(lines: string[]): string[] {
  const found: string[] = [];
  for (const l of lines) {
    if (HIGH_SCHOOL.test(l)) continue;
    const canon = canonicalSchools(l);
    if (canon.length) { found.push(...canon); continue; }
    for (const seg of l.split(/\s+[—–|]\s+|,|\(|\)|:/)) {
      const m = seg.match(INSTITUTION);
      if (m) { found.push(m[1].trim()); break; }
    }
  }
  return uniq(found);
}

const DEGREES: [RegExp, string][] = [
  [/\bdual degree\b/i, "dual degree"], [/\bB\.?\s?Tech\b/i, "B.Tech"], [/\bB\.?\s?E\b\.?/, "B.E."], [/\bM\.?\s?Tech\b/i, "M.Tech"],
  [/\bB\.?\s?Sc\b/i, "B.Sc"], [/\bM\.?\s?Sc\b/i, "M.Sc"], [/\bMBA\b/, "MBA"], [/\bBBA\b/, "BBA"], [/\bB\.?\s?Com\b/i, "B.Com"],
  [/\bBCA\b/, "BCA"], [/\bMCA\b/, "MCA"], [/\bPh\.?\s?D\b/i, "PhD"], [/\bB\.?\s?Des\b/i, "B.Des"],
];
const BRANCHES: [RegExp, string][] = [
  [/computer science|\bcse\b|computer engineering/i, "Computer Science"], [/data science/i, "Data Science"],
  [/artificial intelligence/i, "AI"], [/information technology/i, "Information Technology"],
  [/electronics/i, "Electronics"], [/electrical/i, "Electrical Engineering"], [/mechanical/i, "Mechanical Engineering"],
  [/civil/i, "Civil Engineering"], [/chemical/i, "Chemical Engineering"], [/economics/i, "Economics"],
  [/mathematics|\bmaths\b/i, "Mathematics"], [/physics/i, "Physics"], [/commerce/i, "Commerce"], [/design/i, "Design"],
];
const MONTH_IDX: Record<string, number> = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };

/** "a 2026 Computer Science graduate from Chitkara University", or "a final-year … student at …". */
function buildHeadline(edu: string[], summary: string[], header: string[], institutions: string[], now = new Date()): string {
  const uni = edu.filter((l) => !HIGH_SCHOOL.test(l)).join(" ");
  const branch = BRANCHES.find(([re]) => re.test(uni))?.[1] ?? BRANCHES.find(([re]) => re.test(summary.join(" ")))?.[1];
  const degree = DEGREES.find(([re]) => re.test(uni))?.[1];
  const inst = institutions[0];

  // The latest date in the college lines is the (expected) end of the degree.
  let end: Date | null = null;
  for (const m of uni.matchAll(new RegExp(`(?:(${MONTHS})\\.?\\s*)?((?:19|20)\\d{2})`, "gi"))) {
    const d = new Date(Number(m[2]), m[1] ? MONTH_IDX[m[1].slice(0, 3).toLowerCase()] : 5, 28);
    if (!end || d > end) end = d;
  }
  const ongoing = /\b(present|current|ongoing|expected|pursuing)\b/i.test(uni);
  const subject = branch ?? (degree && !/^(B\.E\.|B\.Tech|M\.Tech)$/.test(degree) ? degree : "");

  if (end && !ongoing && end < now) {
    return [`a ${end.getFullYear()}`, subject, "graduate", inst ? `from ${inst}` : ""].filter(Boolean).join(" ");
  }
  if (end || ongoing || inst || degree) {
    const finalYear = end && end.getTime() - now.getTime() < 365 * 864e5 ? "final-year" : "";
    const words = [finalYear, subject, "student"].filter(Boolean).join(" ");
    return `${/^[aeiou]/i.test(words) ? "an" : "a"} ${words}${inst ? ` at ${inst}` : ""}`;
  }
  // No degree on the CV: use the title line under the name ("Software Engineer | Backend Developer").
  const title = header.slice(1, 3).find((l) => ROLE_WORDS.test(l) && !/@|\d{3}/.test(l));
  return title ? cleanHeadline(title) : "";
}

// ---------------------------------------------------------------------------------------------
// Skills, sectors, cities

const splitItems = (s: string) => s.split(/,|;|•|\||\/(?=\s)/).map((x) => x.replace(/[.()]+$/g, "").replace(/^\(/, "").trim()).filter((x) => x.length > 1 && x.length <= 30);

function skillsFrom(sec: Record<Section, string[]>): { skills: string[]; categories: string[] } {
  const categories: string[] = [];
  const items: string[] = [];
  const loose: string[] = [];
  for (const l of sec.skills) {
    // "Programming: C++, JavaScript" -> the label before the colon is a category, not a skill.
    const m = l.replace(BULLET, "").match(/^([A-Za-z][\w &/+.'-]{1,40}):\s*(.*)$/);
    if (m) { categories.push(m[1].trim()); items.push(...splitItems(m[2])); } else loose.push(l.replace(BULLET, ""));
  }
  items.push(...splitItems(loose.join(" ")));
  const context = [...sec.summary, ...sec.skills, ...sec.experience, ...sec.projects].join("\n");
  const vocab = SKILL_WORDS.filter((s) => hasTerm(context, s));
  const cats = categories.map((c) => c.toLowerCase());
  const skills = uniq([...items, ...vocab]).filter((s) => !isGenericSkill(s) && !cats.includes(s.toLowerCase()));
  return { skills, categories };
}

/** Sectors only from what the person did or says they want: summary, experience, projects, interests. */
const sectorText = (sec: Record<Section, string[]>) => [...sec.summary, ...sec.experience, ...sec.projects, ...sec.interests].join("\n");
const sectorsIn = (text: string) =>
  Object.entries(SECTOR_KEYWORDS).filter(([, kws]) => kws.some((k) => hasWord(text, k))).map(([s]) => s);

function citiesFrom(sec: Record<Section, string[]>): string[] {
  // Contact line first, then where they worked, then the rest.
  const order = [sec.header, sec.experience, sec.education, sec.summary, sec.projects].map((l) => l.join("\n"));
  const out: string[] = [];
  for (const t of order) {
    const hits = INDIAN_CITIES.filter((c) => hasTerm(t, c)).sort((a, b) => indexOfTerm(t, a) - indexOfTerm(t, b));
    out.push(...hits.map(canonicalCity));
  }
  return uniq(out);
}

// ---------------------------------------------------------------------------------------------

/** Deterministic extraction: section-aware dictionaries + regexes. Always runs; the LLM only adds to it. */
export function extractRules(raw: string): Partial<Profile> {
  const email = raw.match(/[\w.+-]+@[\w-]+\.[\w.-]+/)?.[0] ?? "";
  const sec = splitSections(stripLinks(raw));
  const hasEducationSection = sec.education.length > 0;
  const education = hasEducationSection ? institutionsFrom(sec.education) : canonicalSchools(Object.values(sec).flat().join("\n"));
  const companies = experienceCompanies(sec.experience).filter((c) => !education.some((e) => e.toLowerCase().includes(c.toLowerCase())));
  const { skills } = skillsFrom(sec);
  const certifications = sec.certifications.map((l) => l.replace(BULLET, "").trim()).filter(Boolean);
  return {
    name: pickName(sec.header),
    email,
    education,
    companies,
    skills: skills.slice(0, 16),
    interests: sectorsIn(sectorText(sec)),
    cities: citiesFrom(sec),
    headline: buildHeadline(sec.education, sec.summary, sec.header, education),
    certifications,
  };
}

type LlmFacts = {
  name?: string; headline?: string; education?: string[]; companies?: string[];
  skills?: string[]; interests?: string[]; cities?: string[];
};

const SYSTEM = `You extract facts from a CV for a cold-outreach tool. Return ONLY JSON with keys:
name (string, the person's own name exactly as written at the top),
education (array of colleges and universities; no high schools),
companies (array of employers from the Experience section only; never certification issuers, schools or websites),
skills (array of concrete tools, languages and technologies, max 12; no category labels),
interests (array of industries the person wants to work in, max 6; no CS subjects),
cities (array of Indian cities they live or worked in).
Only include facts literally present in the CV. Never invent anything.`;

/** Rules first, then let the local LLM add what the dictionaries missed (kept only if grounded in the right section). */
export async function extractProfile(raw: string): Promise<{ facts: Partial<Profile>; usedLlm: boolean }> {
  const rules = extractRules(raw);
  const clean = stripLinks(raw);
  const llm = await llmJson<LlmFacts>(SYSTEM, clean.slice(0, 6000));
  if (!llm) return { facts: rules, usedLlm: false };

  const sec = splitSections(clean);
  const inText = (s: string, lines: string[]) => lines.join("\n").toLowerCase().includes(s.toLowerCase().trim());
  const ok = (s: unknown): s is string => typeof s === "string" && s.trim().length > 1 && s.length < 80 && !/\|/.test(s);
  const arr = (x: unknown) => (Array.isArray(x) ? x.filter(ok).map((s) => s.trim()) : []);
  const { categories } = skillsFrom(sec);
  const cats = categories.map((c) => c.toLowerCase());

  // Name: the model's, if it's literally in the header block and looks like a person's name.
  const llmName = ok(llm.name) && inText(llm.name, sec.header.slice(0, 3)) && !isSuspiciousName(llm.name) ? titleCase(llm.name) : "";

  const education = uniq([...(rules.education ?? []),
    ...arr(llm.education).filter((e) => inText(e, sec.education) && !HIGH_SCHOOL.test(e)).flatMap((e) => canonicalSchools(e).length ? canonicalSchools(e) : [e])]);

  const expText = sec.experience.join("\n");
  const companies = uniq([...(rules.companies ?? []),
    ...arr(llm.companies).filter((c) => inText(c, sec.experience) && !ROLE_WORDS.test(c) && !isCity(c) && !education.some((e) => e.toLowerCase() === c.toLowerCase()))])
    .sort((a, b) => expText.toLowerCase().indexOf(a.toLowerCase()) - expText.toLowerCase().indexOf(b.toLowerCase()));

  const skills = uniq([...(rules.skills ?? []),
    ...arr(llm.skills).filter((s) => inText(s, [...sec.skills, ...sec.experience, ...sec.projects, ...sec.summary]) && !isGenericSkill(s) && !cats.includes(s.toLowerCase()))]);

  // Interests: only sectors that the summary, experience, projects or interests actually talk about.
  const st = sectorText(sec);
  const llmSectors = arr(llm.interests).filter((i) => !CS_FUNDAMENTALS.includes(i.toLowerCase()) && !isGenericSkill(i))
    .flatMap((i) => Object.entries(SECTOR_KEYWORDS).filter(([s, kws]) => (s.toLowerCase() === i.toLowerCase() || kws.includes(i.toLowerCase())) && kws.some((k) => hasWord(st, k))).map(([s]) => s));

  const cities = uniq([...(rules.cities ?? []), ...arr(llm.cities).map((c) => canonicalCity(titleCase(c))).filter((c) => INDIAN_CITIES.includes(c) && hasTerm(clean, c))]);

  return {
    usedLlm: true,
    facts: {
      ...rules,
      name: llmName || rules.name,
      // The headline is always built from the Education section; the model's free-text title isn't used.
      headline: rules.headline || cleanHeadline(typeof llm.headline === "string" ? llm.headline : ""),
      education,
      companies: companies.slice(0, 12),
      skills: skills.slice(0, 16),
      interests: uniq([...(rules.interests ?? []), ...llmSectors]).slice(0, 8),
      cities,
    },
  };
}
