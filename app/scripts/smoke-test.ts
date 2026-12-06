/**
 * End-to-end check of extract -> rank -> compose on two CVs:
 *  - public/sample-cv.pdf (the fictional Arjun Mehta)
 *  - scripts/fixtures/real-resume.txt (a real resume's unpdf text, contact details redacted)
 * Run: npx tsx scripts/smoke-test.ts   (DISABLE_LLM=1 to test the rules-only path)
 * Exits non-zero if any assertion fails.
 */
import { extractText, getDocumentProxy } from "unpdf";
import fs from "node:fs";
import { extractProfile } from "../src/lib/extract";
import { rankPeople } from "../src/lib/rank";
import { composeDraft } from "../src/lib/compose";
import type { Profile } from "../src/lib/types";

let failures = 0;
const check = (label: string, ok: boolean, got?: unknown) => {
  console.log(`${ok ? "  ok  " : "  FAIL"} ${label}${ok ? "" : `  (got ${JSON.stringify(got)})`}`);
  if (!ok) failures++;
};
const has = (a: string[] | undefined, x: string) => (a ?? []).some((v) => v.toLowerCase() === x.toLowerCase());

async function run(label: string, text: string, extra: Partial<Profile>) {
  console.log(`\n=== ${label} ===`);
  let t = Date.now();
  const { facts, usedLlm } = await extractProfile(text);
  console.log(`extract: ${usedLlm ? "rules + LLM" : "rules"}, ${Date.now() - t} ms\n${JSON.stringify(facts, null, 1)}`);
  const profile = { hometown: "", school: "", outside: "", goal: "", ...facts, ...extra } as Profile;
  const ranked = rankPeople(profile);
  for (const r of ranked.slice(0, 8)) console.log(r.score, r.person.name, "@", r.person.startup.name, "|", r.reasons.map((x) => x.detail).join("; "));
  t = Date.now();
  const drafts = [];
  for (const rp of [ranked[0], ranked[3]]) drafts.push(await composeDraft(profile, rp));
  for (const d of drafts) console.log(`\n${d.generatedBy} (${Date.now() - t} ms)\nSUBJECT: ${d.subject}\n${d.body}`);
  return { facts, ranked, drafts, profile };
}

function draftChecks(name: string, drafts: Awaited<ReturnType<typeof composeDraft>>[], first: string) {
  for (const d of drafts) {
    check(`${name}: intro has no " | "`, !d.body.includes(" | "), d.body.split("\n")[2]);
    check(`${name}: signs off as ${first}`, d.body.trim().endsWith(`\n${first}`), d.body.slice(-30));
    check(`${name}: records the sender`, d.senderName === drafts[0].senderName && !!d.senderName, d.senderName);
  }
}

(async () => {
  // 1. Fictional sample CV
  const pdf = await getDocumentProxy(new Uint8Array(fs.readFileSync("public/sample-cv.pdf")));
  const { text: pages } = await extractText(pdf, { mergePages: false });
  const sample = await run("Sample CV (Arjun Mehta)", (pages as string[]).join("\n"),
    { hometown: "Delhi", school: "DPS RK Puram", outside: "cricket, building side projects", goal: "SDE roles at AI or fintech startups" });
  check("sample: name", sample.facts.name === "Arjun Mehta", sample.facts.name);
  check("sample: IIT Bombay", has(sample.facts.education, "IIT Bombay"), sample.facts.education);
  check("sample: no high school as a college", !(sample.facts.education ?? []).some((e) => /public school/i.test(e)), sample.facts.education);
  for (const c of ["Razorpay", "Zepto", "Goldman Sachs"]) check(`sample: worked at ${c}`, has(sample.facts.companies, c), sample.facts.companies);
  check("sample: Bengaluru", has(sample.facts.cities, "Bengaluru"), sample.facts.cities);
  check("sample: Fintech interest", has(sample.facts.interests, "Fintech"), sample.facts.interests);
  check("sample: top match shares IIT Bombay", sample.ranked[0].reasons.some((r) => r.kind === "school"), sample.ranked[0].reasons);
  draftChecks("sample", sample.drafts, "Arjun");

  // 2. Real resume (unknown college, unknown employer, IBM certifications, LinkedIn URL)
  const real = await run("Real resume (fixture)", fs.readFileSync("scripts/fixtures/real-resume.txt", "utf8"), {});
  const f = real.facts;
  check("real: name is Abhinav Savarni", f.name === "Abhinav Savarni", f.name);
  check("real: Chitkara University", has(f.education, "Chitkara University"), f.education);
  check("real: companies = [Air Drawg Labs]", JSON.stringify(f.companies) === JSON.stringify(["Air Drawg Labs"]), f.companies);
  check("real: no IBM or LinkedIn as employers", !has(f.companies, "IBM") && !has(f.companies, "LinkedIn"), f.companies);
  check("real: IBM is a certification", (f.certifications ?? []).some((c) => /IBM/.test(c)), f.certifications);
  check("real: Chandigarh", has(f.cities, "Chandigarh"), f.cities);
  check("real: no Edtech or Health", !has(f.interests, "Edtech") && !has(f.interests, "Health"), f.interests);
  check("real: no CS fundamentals as interests", !(f.interests ?? []).some((i) => /data structures|algorithms|oop|system design|operating systems/i.test(i)), f.interests);
  check("real: no category labels as skills", !(f.skills ?? []).some((s) => /^(programming|backend development|api development|scalable systems|core strengths)$/i.test(s)), f.skills);
  check("real: headline is a sentence", f.headline === "a 2026 Computer Science graduate from Chitkara University", f.headline);
  draftChecks("real", real.drafts, "Abhinav");
  check("real: intro reads naturally", real.drafts[0].body.includes("I'm Abhinav Savarni, a 2026 Computer Science graduate from Chitkara University."), real.drafts[0].body.split("\n")[2]);

  console.log(failures ? `\n${failures} check(s) failed` : "\nAll checks passed");
  process.exit(failures ? 1 : 0);
})();
