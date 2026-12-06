import { llmJson } from "./llm";
import type { Draft, MatchReason, Profile, RankedPerson } from "./types";

/**
 * Email = deterministic template + at most two AI-written sentences (the "connection" line and
 * the "why this company" line). The model only sees verified facts, and its output is
 * rejected unless it passes the grounding checks below, in which case we fall back to templates.
 * This is how every email stays true: the AI can phrase things, but can't add facts.
 */

const firstName = (n: string) => n.trim().split(/\s+/)[0] ?? "";

function templateConnection(r: MatchReason | undefined, them: string, company: string): string {
  if (!r) return `I've been following ${company} closely and wanted to reach out directly.`;
  switch (r.kind) {
    case "school": return `I noticed we're both from ${r.label}, so I hoped you wouldn't mind a note from a fellow alum.`;
    case "school_family": return `${r.detail.replace(/^Fellow (\w+) alum: \w+ is from/, `As a fellow $1 alum, I noticed you're from`)}, and that made me want to reach out.`;
    case "alumni": return `I've worked at ${company} myself, so I've seen first-hand what the team you built is like.`;
    case "company": return `I saw that you were at ${r.label} before starting ${company}, and I've been there too.`;
    case "sector": return `I've been spending a lot of my time on ${r.label}, and ${company} is one of the teams I most admire in the space.`;
    case "skill": return `${r.detail}, so I'd love to understand the problems your team is solving.`;
    case "city": return `I'm also based in ${r.label} and have been following what ${company} is building.`;
  }
}

function subjectFor(r: MatchReason | undefined, profile: Profile, company: string): string {
  const who = profile.education[0] ? `${profile.education[0]} student` : "Student";
  if (!r) return `${who} interested in ${company}`;
  const hook = { school: `Fellow ${r.label} alum`, school_family: `Fellow ${r.label} alum`, alumni: `Ex-${company} intern`, company: `Ex-${r.label}`, sector: `${r.label} builder`, skill: `${r.label} engineer`, city: `${r.label}-based` }[r.kind];
  return `${hook} | ${who} interested in ${company}`;
}

function assemble(profile: Profile, rp: RankedPerson, connection: string, why: string): string {
  const p = rp.person;
  const intro = profile.headline ? `I'm ${profile.name}, ${profile.headline.replace(/^I am |^I'm /i, "")}.` : `I'm ${profile.name}.`;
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

const SYSTEM = `You help a student write a cold email to a startup founder in India. Write in the FIRST PERSON as the sender, addressing the founder as "you".
Return ONLY JSON: {"connection": string, "why": string}.
"connection": ONE sentence, max 28 words, built on the first shared fact.
"why": ONE sentence, max 28 words, on what draws the sender to the company, using only the company description and the sender's matching interest.
Never invent facts, numbers, projects or achievements. No clichés, no exclamation marks.

Example input: sharedFacts ["Sender and founder both studied at IIT Delhi"], company "Meesho" about "Zero-commission e-commerce marketplace for Bharat sellers", matchingInterest "E-commerce"
Example output: {"connection": "I'm a fellow IIT Delhi student, and seeing an IIT Delhi founder build Meesho is a big part of why I'm writing.", "why": "A zero-commission marketplace for Bharat sellers is the kind of e-commerce problem I want to spend my early career on."}`;

const BANNED = /!|\[|\{|as an ai|shared fact|relevant candidate|collaboration|align|you both|both of us|synerg|leverag|passionate|huge fan|finds you well|perfect match|alumnus|alumna|excited to connect/i;

/** Returns null if the sentence fails grounding checks. */
function validate(sentence: unknown, mustMention: string[], allowedText: string, recipientFirst: string): string | null {
  if (typeof sentence !== "string") return null;
  const s = sentence.replace(/\s+/g, " ").trim();
  // The email is addressed to the founder, so naming them in the third person is a tell of a bad generation.
  if (new RegExp(`\\b${recipientFirst}\\b`, "i").test(s)) return null;
  const words = s.split(" ").length;
  if (words < 6 || words > 40 || BANNED.test(s)) return null;
  // Must reference at least one of the facts we asked it to use.
  if (mustMention.length && !mustMention.some((m) => s.toLowerCase().includes(m.toLowerCase()))) return null;
  // Any number in the sentence must appear in the facts (blocks invented stats).
  const nums = s.match(/\d[\d,.]*/g) ?? [];
  if (nums.some((n) => !allowedText.includes(n))) return null;
  // Capitalised names/orgs must come from the facts (blocks invented companies/schools).
  const proper = s.match(/(?<!^|[.?]\s)\b[A-Z][a-zA-Z.&]+\b/g) ?? [];
  const lowerAllowed = allowedText.toLowerCase();
  if (proper.some((w) => !["I", "I'm", "I've", "I'd", "India", "Indian"].includes(w) && !lowerAllowed.includes(w.toLowerCase()))) return null;
  return s;
}

export async function composeDraft(profile: Profile, rp: RankedPerson): Promise<Draft> {
  const p = rp.person;
  const top = rp.reasons.slice(0, 2);
  const factsUsed = top.map((r) => r.detail);
  const tConnection = templateConnection(top[0], p.name, p.startup.name);
  const interest = top.find((r) => r.kind === "sector")?.label ?? profile.interests[0];
  const tWhy = interest
    ? `What ${p.startup.name} is building in ${interest} is exactly the kind of work I want to do early in my career.`
    : `What ${p.startup.name} is building is exactly the kind of problem I want to work on early in my career.`;

  const facts = {
    sender: { name: profile.name, headline: profile.headline },
    founder: { name: p.name, role: p.role, company: p.startup.name },
    company: { name: p.startup.name, about: p.startup.about, sectors: p.startup.sectors },
    sharedFacts: top.map((r) => r.detail.replace(/^You and (\w+) both/, "Sender and founder both").replace(/^You've both/, "Sender and founder have both").replace(/^You're both/, "Sender and founder are both").replace(/^You've worked/, "Sender has worked").replace(/^You're interested/, "Sender is interested").replace(/^Your /, "Sender's ")),
    matchingInterest: interest ?? null,
  };
  const allowedText = JSON.stringify(facts);
  const out = await llmJson<LlmLines>(SYSTEM, JSON.stringify(facts, null, 1), 40_000);
  const fn = firstName(p.name);
  const connection = validate(out?.connection, top.map((r) => r.label), allowedText, fn);
  const why = validate(out?.why, [p.startup.name, ...p.startup.sectors, ...profile.interests], allowedText, fn);
  const usedLlm = !!(connection || why);

  return {
    personId: p.id,
    subject: subjectFor(top[0], profile, p.startup.name),
    body: assemble(profile, rp, connection ?? tConnection, why ?? tWhy),
    factsUsed,
    generatedBy: usedLlm ? "llm" : "template",
    updatedAt: new Date().toISOString(),
  };
}
