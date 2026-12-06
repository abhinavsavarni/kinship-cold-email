/**
 * Builds data/demo.json: the "See a demo" profile, 8 example drafts and a small pipeline.
 *
 * The hosted site has no local model, so the two flexible sentences of each demo draft ("connection"
 * and "why") were written by hand with Claude and are stored below as data. They are labelled
 * generatedBy: "example" in the app and never presented as model output. Every sentence must pass the
 * same validate() checks as live LLM output, with the same grounding facts, and stay within 28 words.
 * If one fails, rewrite it here; nothing is forced through.
 *
 * Run: npx tsx scripts/build-demo.ts
 */
process.env.DISABLE_LLM = "1"; // rules-only extraction, exactly what the hosted site does

import fs from "node:fs";
import { extractText, getDocumentProxy } from "unpdf";
import { extractProfile } from "../src/lib/extract";
import { rankPeople } from "../src/lib/rank";
import { assemble, groundingFor, spansFor, subjectFor, validate } from "../src/lib/compose";
import type { Draft, Profile, Stage } from "../src/lib/types";

/** Hand-written sentences, keyed by founder id. Only that founder's shared facts and the company's `about`. */
const SENTENCES: Record<string, { connection: string; why: string }> = {
  "composio:soham-ganatra": {
    connection: "I noticed we're both from IIT Bombay, and it was good to see a fellow alum building tools for AI agents.",
    why: "Connecting AI agents to hundreds of apps is the kind of AI infrastructure problem I want to work on at the start of my career.",
  },
  "composio:karan-vaidya": {
    connection: "As a fellow IIT Bombay graduate, I wanted to write to you directly about the work Composio is doing with AI agents.",
    why: "An integration layer that lets AI agents use real apps is the kind of AI work I'd most like to learn from.",
  },
  "browserstack:ritesh-arora": {
    connection: "I noticed we're both from IIT Bombay, so I hoped you'd be open to a note from a fellow alum.",
    why: "Testing web and mobile apps on real browsers and devices is a developer tools problem I'd like to understand from the inside.",
  },
  "browserstack:nakul-aggarwal": {
    connection: "We both studied at IIT Bombay, which is why I wanted to reach out to you about BrowserStack.",
    why: "I'm interested in developer tools, and a cloud platform for testing on real browsers and devices is exactly the kind I'd like to help build.",
  },
  "krutrim:bhavish-aggarwal": {
    connection: "I saw that you studied at IIT Bombay too, and that's a big part of why I'm writing.",
    why: "An Indian company building foundation models, AI cloud and chips is the AI work I'd most like to be close to early in my career.",
  },
  "sarvam-ai:pratyush-kumar": {
    connection: "As a fellow IIT Bombay alum, I've been following what Sarvam AI is building and wanted to reach out.",
    why: "Indic-language LLMs and speech models are the part of AI I care about most.",
  },
  "razorpay:harshil-mathur": {
    connection: "I've worked at Razorpay myself, and as a fellow IIT alum I wanted to write to you directly.",
    why: "Payments and banking infrastructure for Indian businesses is the fintech work I'd most like to keep doing early in my career.",
  },
  "razorpay:shashank-kumar": {
    connection: "Having worked at Razorpay, and as a fellow IIT alum, I hoped you wouldn't mind a short note from me.",
    why: "Seeing how Razorpay builds payments for Indian businesses up close is why fintech is where I want to start my career.",
  },
};

/** A small pipeline. Dates are stored as "days ago" and turned into real dates when the demo loads. */
const PIPELINE: { personId: string; history: { stage: Stage; daysAgo: number; note?: string }[] }[] = [
  { personId: "razorpay:harshil-mathur", history: [{ stage: "Drafted", daysAgo: 9 }, { stage: "Sent", daysAgo: 8 }, { stage: "Replied", daysAgo: 3, note: "Asked for a call next week" }] },
  { personId: "composio:soham-ganatra", history: [{ stage: "Drafted", daysAgo: 7 }, { stage: "Sent", daysAgo: 6 }] },
  { personId: "browserstack:ritesh-arora", history: [{ stage: "Drafted", daysAgo: 3 }, { stage: "Sent", daysAgo: 2 }] },
];

(async () => {
  const pdf = await getDocumentProxy(new Uint8Array(fs.readFileSync("public/sample-cv.pdf")));
  const { text } = await extractText(pdf, { mergePages: false });
  const { facts, usedLlm } = await extractProfile((text as string[]).join("\n"));
  if (usedLlm) throw new Error("Expected rules-only extraction");

  // Same answers the "Try a sample CV" button fills in.
  const profile: Profile = {
    name: "", email: "", headline: "", education: [], companies: [], skills: [], interests: [], cities: [],
    hometown: "New Delhi", school: "Delhi Public School, R.K. Puram",
    outside: "Playing cricket, building side projects for farmers", goal: "Software engineering roles at AI or fintech startups",
    ...facts, cvFileName: "Arjun_Mehta_Sample_CV.pdf",
  };

  const top8 = rankPeople(profile).slice(0, 8);
  let failures = 0;
  const drafts: Draft[] = [];
  for (const rp of top8) {
    const id = rp.person.id;
    const s = SENTENCES[id];
    if (!s) { console.error(`No sentences written for ${id}`); failures++; continue; }
    const g = groundingFor(profile, rp);
    for (const [which, sentence, must] of [["connection", s.connection, g.connectionMust], ["why", s.why, g.whyMust]] as const) {
      const words = sentence.split(/\s+/).length;
      const v = validate(sentence, [...must], g.allowedText, g.recipientFirst);
      const ok = "ok" in v && words <= 28;
      console.log(`${ok ? "  ok  " : "  FAIL"} ${id} ${which} (${words} words)${"rejected" in v ? `: ${v.rejected}` : words > 28 ? ": over 28 words" : ""}`);
      if (!ok) failures++;
    }
    drafts.push({
      personId: id,
      subject: subjectFor(g.top[0], profile, rp.person.startup.name),
      body: assemble(profile, rp, s.connection, s.why),
      factsUsed: g.top.map((r) => r.detail),
      factSpans: spansFor(g.top, s.connection, s.why),
      generatedBy: "example",
      senderName: profile.name,
      updatedAt: "",
    });
  }
  const unused = Object.keys(SENTENCES).filter((id) => !top8.some((r) => r.person.id === id));
  if (unused.length) { console.error(`Sentences for founders not in the top 8: ${unused.join(", ")}`); failures++; }
  if (failures) { console.error(`\n${failures} problem(s). Rewrite the sentences above; demo.json was not written.`); process.exit(1); }

  const inPipeline = new Set(PIPELINE.map((e) => e.personId));
  const pipeline = [
    ...PIPELINE,
    ...drafts.filter((d) => !inPipeline.has(d.personId)).map((d, i) => ({ personId: d.personId, history: [{ stage: "Drafted" as Stage, daysAgo: 1 + (i % 3) }] })),
  ];
  fs.writeFileSync("data/demo.json", JSON.stringify({ profile, drafts, pipeline }, null, 1) + "\n");
  console.log(`\nWrote data/demo.json: ${drafts.length} example drafts, ${pipeline.length} pipeline entries.`);
})();
