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
import { compareRanked, rankPeople, sameCompany } from "../src/lib/rank";
import { startups } from "../src/lib/data";
import { canonicalCompany } from "../src/lib/normalize";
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

/** Data audit for app/data/startups.json: the problems an independent review found, as rules. */
function dataChecks() {
  console.log("\n=== Data audit (startups.json) ===");
  // Roles, activities and self-employment are not employers.
  const NOT_A_COMPANY = /\b(trading|trader|educator|teacher|freelanc\w*|self[- ]employed|youtube(r)?|student|intern(ship)?|consultant|blogger|investor|founder|tutor)\b/i;
  const problems: string[] = [];
  for (const s of startups) {
    if (!s.sources?.length) problems.push(`${s.name}: no sources`);
    const own = [s.name, ...(s.formerNames ?? [])];
    for (const f of s.founders) {
      const who = `${f.name} (${s.name})`;
      if (!(f.sources?.length || s.sources?.length)) problems.push(`${who}: no sources`);
      const seen = new Set<string>();
      for (const p of f.previous) {
        if (own.some((o) => sameCompany(o, p))) problems.push(`${who}: own company "${p}" in previous`);
        if (NOT_A_COMPANY.test(p)) problems.push(`${who}: "${p}" is not a company`);
        if (canonicalCompany(p) !== p) problems.push(`${who}: "${p}" should be "${canonicalCompany(p)}"`);
        const key = canonicalCompany(p).toLowerCase();
        if (seen.has(key)) problems.push(`${who}: "${p}" listed twice`);
        seen.add(key);
      }
    }
  }
  check("data: no founder data problems", problems.length === 0, problems);
  const prev = (sid: string, name: string) => startups.find((s) => s.id === sid)?.founders.find((f) => f.name === name)?.previous ?? ["missing"];
  check("data: no 'Stock trading' for Nithin Kamath", !prev("zerodha", "Nithin Kamath").includes("Stock trading"), prev("zerodha", "Nithin Kamath"));
  check("data: no 'YouTube educator' for Alakh Pandey", !prev("physicswallah", "Alakh Pandey").includes("YouTube educator"), prev("physicswallah", "Alakh Pandey"));
  check("data: Sriharsha Majety has a sourced past employer", prev("swiggy", "Sriharsha Majety").length > 0, prev("swiggy", "Sriharsha Majety"));
  check("data: BCG on a CV matches Boston Consulting Group", sameCompany("BCG", "Boston Consulting Group"));
}

/** Ties between co-founders break the same way every time, whatever order founders arrive in. */
function orderChecks(profile: Profile) {
  const a = rankPeople(profile).map((r) => r.person.id);
  const b = rankPeople(profile).map((r) => r.person.id);
  check("rank: same order on every run", JSON.stringify(a) === JSON.stringify(b));
  const ranked = rankPeople(profile);
  const resorted = [...ranked].reverse().sort(compareRanked).map((r) => r.person.id);
  check("rank: order doesn't depend on input order", JSON.stringify(resorted) === JSON.stringify(a));
  const ties = ranked.filter((r, i) => i > 0 && r.score === ranked[i - 1].score && r.person.startup.id === ranked[i - 1].person.startup.id);
  check("rank: tied co-founders are ordered by the tie-breaker", ties.every((r) => compareRanked(ranked[ranked.indexOf(r) - 1], r) < 0), ties.map((t) => t.person.id));
}

function draftChecks(name: string, drafts: Awaited<ReturnType<typeof composeDraft>>[], first: string) {
  for (const d of drafts) {
    check(`${name}: intro has no " | "`, !d.body.includes(" | "), d.body.split("\n")[2]);
    check(`${name}: signs off as ${first}`, d.body.trim().endsWith(`\n${first}`), d.body.slice(-30));
    check(`${name}: records the sender`, d.senderName === drafts[0].senderName && !!d.senderName, d.senderName);
  }
}

(async () => {
  dataChecks();

  // 1. Fictional sample CV
  const pdf = await getDocumentProxy(new Uint8Array(fs.readFileSync("public/sample-cv.pdf")));
  const { text: pages } = await extractText(pdf, { mergePages: false });
  const sample = await run("Sample CV (Arjun Mehta)", (pages as string[]).join("\n"),
    { hometown: "Delhi", school: "DPS RK Puram", outside: "cricket, building side projects", goal: "SDE roles at AI or fintech startups" });
  check("sample: name", sample.facts.name === "Arjun Mehta", sample.facts.name);
  orderChecks(sample.profile);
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
