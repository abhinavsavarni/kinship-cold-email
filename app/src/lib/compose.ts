import { llmJson } from "./llm";
import { cleanHeadline, sectorPhrase } from "./normalize";
import type { Draft, FactSpan, MatchReason, Profile, RankedPerson } from "./types";

/**
 * Email = deterministic template + at most two AI-written sentences (the "connection" line and
 * the "why this company" line). The model only sees verified facts, and its output is
 * rejected unless it passes the grounding checks below, in which case we fall back to templates.
 * This is how every email stays true: the AI can phrase things, but can't add facts.
 */

const firstName = (n: string) => n.trim().split(/\s+/)[0] ?? "";

export function templateConnection(r: MatchReason | undefined, them: string, company: string): string {
  if (!r) return `I've been following ${company} closely and wanted to reach out directly.`;
  switch (r.kind) {
    case "school": return `I noticed we're both from ${r.label}, so I hoped you wouldn't mind a note from a fellow alum.`;
    case "school_family": return `${r.detail.replace(/^Fellow (\w+) alum: \w+ is from/, `As a fellow $1 alum, I noticed you're from`)}, and that made me want to reach out.`;
    case "alumni": return `I've worked at ${company} myself, so I've seen first-hand what the team you built is like.`;
    case "company": return `I saw that you were at ${r.label} before starting ${company}, and I've been there too.`;
    case "sector": return `I've been following ${sectorPhrase(r.label)} closely, and ${company} is one of the teams I most admire in the space.`;
    case "skill": return `I've been working with ${r.label}, which feels close to what ${company} is building.`;
    case "city": return `I'm also based in ${r.label} and have been following what ${company} is building.`;
  }
}

/** "a 2026 Computer Science graduate from Chitkara University" -> "Computer Science graduate"; "a backend engineer" -> "Backend engineer". */
export function roleFromHeadline(headline: string): string {
  const h = cleanHeadline(headline)
    .replace(/^(a|an|the)\s+/i, "")
    .replace(/\b(19|20)\d{2}\b\s*/g, "")
    .replace(/\s+(from|at|in|with)\s+.*$/i, "")
    .trim();
  const role = h || "student";
  return role.charAt(0).toUpperCase() + role.slice(1);
}

export function subjectFor(r: MatchReason | undefined, profile: Profile, company: string): string {
  const who = roleFromHeadline(profile.headline);
  const whoLower = /^[A-Z][a-z]/.test(who) && !/^[A-Z][a-z]+ [A-Z]/.test(who) ? who.charAt(0).toLowerCase() + who.slice(1) : who;
  if (!r) return `${who} interested in ${company}`;
  switch (r.kind) {
    case "school": case "school_family": return `Fellow ${r.label} alum interested in ${company}`;
    case "alumni": return `${who} who worked at ${company}`;
    case "company": return `${who}, also ex-${r.label}, interested in ${company}`;
    case "sector": return `${who} interested in ${company}'s ${sectorPhrase(r.label)} work`;
    case "skill": return `${who} with ${r.label} experience, interested in ${company}`;
    case "city": return `${r.label}-based ${whoLower} interested in ${company}`;
  }
}

export function assemble(profile: Profile, rp: RankedPerson, connection: string, why: string): string {
  const p = rp.person;
  const headline = cleanHeadline(profile.headline);
  const intro = headline ? `I'm ${profile.name}, ${headline}.` : `I'm ${profile.name}.`;
  const sign = firstName(profile.name) || profile.name;
  return [
    `Hi ${firstName(p.name)},`,
    "",
    `I hope you're doing well. ${intro}`,
    "",
    `${connection} ${why}`.trim(),
    "",
    `Would you be open to a 15-minute call to hear how ${p.startup.name} thinks about early-career hires? I'd really value your perspective, and I'd love to contribute if there's a fit.`,
    "",
    profile.cvFileName ? "I've attached my CV for reference." : "",
    "",
    `Best,`,
    sign,
  ].filter((l, i, a) => !(l === "" && a[i - 1] === "")).join("\n");
}

type LlmLines = { connection?: string; why?: string };

const SYSTEM = `You help someone early in their career write a cold email to a startup founder in India. Write in the FIRST PERSON as the sender, addressing the founder as "you".
Return ONLY JSON: {"connection": string, "why": string}.
"connection": ONE sentence, max 28 words, built on the first shared fact.
"why": ONE sentence, max 28 words, on what draws the sender to the company, using only the company description and the sender's matching interest.
Never invent facts, numbers, projects or achievements. No clichés, no exclamation marks.

Example input: sharedFacts ["Sender and founder both studied at IIT Delhi"], company "Meesho" about "Zero-commission e-commerce marketplace for Bharat sellers", matchingInterest "E-commerce"
Example output: {"connection": "I'm a fellow IIT Delhi student, and seeing an IIT Delhi founder build Meesho is a big part of why I'm writing.", "why": "A zero-commission marketplace for Bharat sellers is the kind of e-commerce problem I want to spend my early career on."}`;

const BANNED = /!|\[|\{|as an ai|shared fact|relevant candidate|collaboration|align|you both|both of us|synerg|leverag|passion|resonat|huge fan|finds you well|perfect match|perfect fit|alumnus|alumna|excited to connect|sender|the founder/i;

type Check = { ok: string } | { rejected: string };

/** Grounding checks for one model-written sentence. Returns the cleaned sentence, or why it was rejected. */
export function validate(sentence: unknown, mustMention: string[], allowedText: string, recipientFirst: string): Check {
  if (typeof sentence !== "string") return { rejected: "missing" };
  const s = sentence.replace(/\s+/g, " ").trim();
  // The email is addressed to the founder, so naming them in the third person is a tell of a bad generation.
  if (new RegExp(`\\b${recipientFirst}\\b`, "i").test(s)) return { rejected: `names the recipient (${recipientFirst})` };
  const words = s.split(" ").length;
  if (words < 6 || words > 40) return { rejected: `${words} words` };
  const banned = s.match(BANNED);
  if (banned) return { rejected: `banned phrase "${banned[0]}"` };
  // Must reference at least one of the facts we asked it to use.
  if (mustMention.length && !mustMention.some((m) => s.toLowerCase().includes(m.toLowerCase()))) return { rejected: `mentions none of: ${mustMention.join(", ")}` };
  // Any number in the sentence must appear in the facts (blocks invented stats).
  const badNum = (s.match(/\d[\d,.]*/g) ?? []).find((n) => !allowedText.includes(n.replace(/[.,]$/, "")));
  if (badNum) return { rejected: `number not in facts: ${badNum}` };
  // Capitalised names/orgs must come from the facts, the sender's profile included (blocks invented companies/schools).
  const lowerAllowed = allowedText.toLowerCase();
  const proper = (s.match(/(?<!^|[.?]\s)\b[A-Z][a-zA-Z.&]+\b/g) ?? []).map((w) => w.replace(/\.$/, ""));
  const unknown = proper.find((w) => !["I", "I'm", "I've", "I'd", "India", "Indian"].includes(w) && !lowerAllowed.includes(w.toLowerCase()));
  if (unknown) return { rejected: `proper noun not in facts: ${unknown}` };
  return { ok: s };
}

const devLog = (...a: unknown[]) => { if (process.env.NODE_ENV !== "production") console.log("[compose]", ...a); };

/**
 * Links the two flexible sentences to the facts they rest on. The opener is always built on the top
 * fact; the second sentence is credited with any other fact whose label it mentions.
 */
export function spansFor(top: MatchReason[], connection: string, why: string): FactSpan[] {
  const spans: FactSpan[] = [];
  const mentions = (s: string, r: MatchReason) => [r.label, sectorPhrase(r.label)].some((l) => s.toLowerCase().includes(l.toLowerCase()));
  if (top[0]) spans.push({ fact: top[0].detail, text: connection, kind: top[0].kind });
  for (const r of top.slice(1)) {
    if (mentions(why, r)) spans.push({ fact: r.detail, text: why, kind: r.kind });
    else if (mentions(connection, r)) spans.push({ fact: r.detail, text: connection, kind: r.kind });
  }
  return spans;
}

/**
 * Everything the two flexible sentences are checked against: the facts the model is shown (which are
 * also the only text proper nouns and numbers may come from) and the labels each sentence must mention.
 * Shared by composeDraft and scripts/build-demo.ts, so example drafts pass the exact same checks.
 */
export function groundingFor(profile: Profile, rp: RankedPerson) {
  const p = rp.person;
  const top = rp.reasons.slice(0, 2);
  const interest = top.find((r) => r.kind === "sector")?.label ?? profile.interests[0];
  const facts = {
    sender: { name: profile.name, headline: cleanHeadline(profile.headline), education: profile.education, companies: profile.companies, cities: profile.cities },
    founder: { name: p.name, role: p.role, company: p.startup.name },
    company: { name: p.startup.name, about: p.startup.about, sectors: p.startup.sectors },
    // Written from the sender's side, so the model copies first-person phrasing rather than "Sender's …".
    sharedFacts: top.map((r) => r.detail.replace(/^You and (\w+) both/, "The founder and I both").replace(/^You've both/, "The founder and I have both").replace(/^You're both/, "The founder and I are both").replace(/^You've worked/, "I've worked").replace(/^You're interested/, "I'm interested").replace(/^Your /, "My ").replace(/^Fellow (\w+) alum: \w+ is from (.+), you're from/, "Fellow $1 alum: the founder is from $2, I'm from")),
    matchingInterest: interest ?? null,
  };
  return {
    top, interest, facts,
    allowedText: JSON.stringify(facts),
    connectionMust: top.map((r) => r.label),
    whyMust: [p.startup.name, ...p.startup.sectors, ...profile.interests],
    recipientFirst: firstName(p.name),
  };
}

export async function composeDraft(profile: Profile, rp: RankedPerson): Promise<Draft> {
  const p = rp.person;
  const g = groundingFor(profile, rp);
  const { top, interest } = g;
  const factsUsed = top.map((r) => r.detail);
  const tConnection = templateConnection(top[0], p.name, p.startup.name);
  // When the opener already names the sector, the second sentence talks about the team instead of repeating it.
  const tWhy = top[0]?.kind === "sector"
    ? `I'd love to understand the problems your team is working on right now, and where someone starting out could be useful.`
    : interest
      ? `What ${p.startup.name} is building in ${sectorPhrase(interest)} is exactly the kind of work I want to do early in my career.`
      : `What ${p.startup.name} is building is exactly the kind of problem I want to work on early in my career.`;

  const { facts, allowedText } = g;
  const out = await llmJson<LlmLines>(SYSTEM, JSON.stringify(facts, null, 1), 40_000);
  const c = validate(out?.connection, g.connectionMust, allowedText, g.recipientFirst);
  const w = validate(out?.why, g.whyMust, allowedText, g.recipientFirst);
  if (out) {
    if ("rejected" in c) devLog(`${p.name}: connection rejected (${c.rejected}):`, out.connection);
    if ("rejected" in w) devLog(`${p.name}: why rejected (${w.rejected}):`, out.why);
  }
  // The model copies sector names as written ("Developer tools"); lower-case them mid-sentence like the template does.
  const sectors = [...new Set([...p.startup.sectors, ...top.filter((r) => r.kind === "sector").map((r) => r.label)])];
  const tidy = (x: string) => sectors.reduce((t, sec) => t.replace(new RegExp(`(?<=[^.!?\\s]\\s)${sec.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "g"), sectorPhrase(sec)), x);
  const connection = "ok" in c ? tidy(c.ok) : null;
  const why = "ok" in w ? tidy(w.ok) : null;

  return {
    personId: p.id,
    subject: subjectFor(top[0], profile, p.startup.name),
    body: assemble(profile, rp, connection ?? tConnection, why ?? tWhy),
    factsUsed,
    factSpans: spansFor(top, connection ?? tConnection, why ?? tWhy),
    generatedBy: connection || why ? "llm" : "template",
    senderName: profile.name,
    updatedAt: new Date().toISOString(),
  };
}
