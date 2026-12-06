export type Founder = {
  name: string;
  role: string;
  education: string[];
  previous: string[];
  /** Sources for facts added after the startup-level sources, e.g. a past employer from a company bio. */
  sources?: string[];
};

export type Startup = {
  id: string;
  name: string;
  domain: string;
  city: string;
  sectors: string[];
  stage: string;
  founded: number;
  about: string;
  why: string;
  founders: Founder[];
  sources: string[];
  /** Earlier names of this same company (Zepto was KiranaKart). Never a "previous employer". */
  formerNames?: string[];
};

export type EmailCandidate = {
  email: string;
  pattern: string;
  prior: number;
  confidence: number;
  status: "published" | "pattern_confirmed" | "unverified" | "valid" | "invalid" | "catch_all" | "no_mx";
  /** For "published": where the founder or their company published it, and when we found it. */
  source?: string;
  sourceType?: string;
  foundOn?: string;
  /** Published, but not on the startup's domain (a personal address or an earlier company). */
  offDomain?: boolean;
  /** For "pattern_confirmed": the published colleague address that fixed the domain's pattern. */
  confirmedBy?: { email: string; founder: string; source: string };
};

export type EmailInfo = {
  mxProvider: string;
  mxHosts: string[];
  catchAll: boolean | null;
  best: EmailCandidate;
  candidates: EmailCandidate[];
};

/** A founder joined with their company: the unit we rank, view, email and track. */
export type Person = Founder & {
  id: string; // `${startupId}:${slug(name)}`
  startup: Startup;
  email: EmailInfo | null;
};

/** Facts extracted from the user's CV + answers. Everything here is user-editable. */
export type Profile = {
  name: string;
  email: string;
  headline: string; // "a final-year CS student at IIT Bombay"
  education: string[]; // canonical, e.g. "IIT Bombay"
  companies: string[]; // past employers / internships
  skills: string[];
  interests: string[]; // sectors + free-text interests
  cities: string[]; // where they live / want to work
  hometown: string;
  school: string;
  outside: string; // what they spend real time on outside work
  goal: string; // what they are looking for
  certifications?: string[]; // courses and certificates; never treated as employers
  cvFileName?: string;
};

export type MatchReason = {
  kind: "school" | "school_family" | "company" | "alumni" | "sector" | "skill" | "city";
  label: string; // short chip text, e.g. "IIT Bombay"
  detail: string; // full sentence, e.g. "Both studied at IIT Bombay"
  weight: number;
};

export type FactSpan = { fact: string; text: string; kind?: MatchReason["kind"] };

export type RankedPerson = { person: Person; score: number; reasons: MatchReason[] };

export type Draft = {
  personId: string;
  subject: string;
  body: string;
  factsUsed: string[];
  generatedBy: "llm" | "template" | "example"; // example: hand-written demo drafts, see scripts/build-demo.ts
  /** Which sentence of the body uses which shared fact (matched by substring; dropped if the text is edited away). */
  factSpans?: FactSpan[];
  senderName?: string; // who the draft was written as, so a new CV never inherits old drafts
  updatedAt: string;
};

export const STAGES = ["To contact", "Drafted", "Sent", "Replied", "Meeting booked", "Closed"] as const;
export type Stage = (typeof STAGES)[number];

export type PipelineEntry = {
  personId: string;
  stage: Stage;
  history: { stage: Stage; at: string; note?: string }[];
  note?: string;
  followUpOn?: string; // ISO date
};
