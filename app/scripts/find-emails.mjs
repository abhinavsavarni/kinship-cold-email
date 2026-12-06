#!/usr/bin/env node
/**
 * Founder email finder + verifier (free, no API keys).
 *
 * Pipeline per founder:
 *   1. Generate candidates from common corporate patterns (first@, first.last@, firstl@, ...),
 *      ordered by how common each pattern is for Indian startups (prior, see PATTERN_PRIOR).
 *   2. DNS MX lookup on the company domain (free): no MX => domain can't receive mail => drop.
 *      Detect the mail provider from MX hosts (Google Workspace / Microsoft 365 / Zoho / other).
 *   3. Optional SMTP RCPT probe (--smtp): connect to MX on port 25, EHLO, MAIL FROM, RCPT TO for
 *      each candidate, then QUIT. No email is ever sent (no DATA command). A random address is
 *      probed first to detect catch-all domains, where RCPT always says yes and gives no signal.
 *      Needs outbound port 25, which most home ISPs and clouds block, so it's off by default.
 *   4. Score: confidence = pattern prior x domain signal x SMTP result.
 *   5. Merge published addresses from data/published-emails.json: addresses a founder or their company
 *      published themselves (contact pages, GitHub commit metadata, personal sites), each with its source
 *      URL. These rank first ("published"). One published address on a domain fixes that domain's
 *      pattern, so the other founders there get a "pattern_confirmed" address: more likely than a prior,
 *      but never called verified.
 *   6. Measure the plain pattern guesser against the published addresses (top-1 and top-3 hit rate).
 *
 * Usage: node scripts/find-emails.mjs [--smtp] [--out data/founder-emails.json]
 */
import { promises as dns } from "node:dns";
import net from "node:net";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const SMTP = args.includes("--smtp");
const outIdx = args.indexOf("--out");
const OUT = path.resolve(here, "..", outIdx >= 0 ? args[outIdx + 1] : "data/founder-emails.json");
const startups = JSON.parse(fs.readFileSync(path.resolve(here, "../data/startups.json"), "utf8"));

// Rough share of each pattern among startup founders' work emails (from public pattern
// datasets / founders' own published addresses). Founders of small companies overwhelmingly use first@.
const PATTERN_PRIOR = {
  "{first}": 0.55,
  "{first}.{last}": 0.15,
  "{first}{last}": 0.07,
  "{f}{last}": 0.07,
  "{first}{l}": 0.05,
  "{first}_{last}": 0.03,
  "{last}": 0.03,
  "{f}.{last}": 0.03,
  "{last}.{first}": 0.02,
};

// Patterns the guesser doesn't try, but which a published address can reveal (e.g. nithin.k@zerodha.com).
const EXTRA_PATTERNS = ["{first}.{l}", "{f}{l}", "{last}{f}", "{first}-{last}", "{last}{first}", "{f}{last}{l}"];

const clean = (s) => s.toLowerCase().normalize("NFKD").replace(/[^a-z]/g, "");
const nameParts = (fullName) => {
  const parts = fullName.trim().split(/\s+/).map(clean).filter(Boolean);
  return { first: parts[0], last: parts.length > 1 ? parts[parts.length - 1] : "" };
};
const fill = (pat, { first, last }) => pat
  .replace("{first}", first).replace("{last}", last).replace("{f}", first[0]).replace("{l}", last[0] ?? "");

/** Which name pattern a published address follows, or null if it isn't built from the name. */
export function patternOf(email, fullName) {
  const local = email.split("@")[0].toLowerCase();
  const n = nameParts(fullName);
  for (const pat of [...Object.keys(PATTERN_PRIOR), ...EXTRA_PATTERNS]) {
    if (!n.last && /last|\{l\}/.test(pat)) continue;
    if (fill(pat, n) === local) return pat;
  }
  return null;
}

export function candidates(fullName, domain) {
  const parts = fullName.trim().split(/\s+/).map(clean).filter(Boolean);
  const first = parts[0];
  const last = parts.length > 1 ? parts[parts.length - 1] : "";
  const out = [];
  for (const [pat, prior] of Object.entries(PATTERN_PRIOR)) {
    if (!last && /last|\{l\}/.test(pat)) continue;
    const local = pat
      .replace("{first}", first).replace("{last}", last)
      .replace("{f}", first[0]).replace("{l}", last[0] ?? "");
    out.push({ email: `${local}@${domain}`, pattern: pat, prior });
  }
  return out;
}

function provider(mx) {
  const h = mx.map((m) => m.exchange.toLowerCase()).join(" ");
  if (h.includes("google") || h.includes("googlemail")) return "Google Workspace";
  if (h.includes("outlook") || h.includes("microsoft")) return "Microsoft 365";
  if (h.includes("zoho")) return "Zoho Mail";
  if (h.includes("pphosted") || h.includes("mimecast") || h.includes("barracuda")) return "Security gateway";
  return mx.length ? "Other" : "None";
}

async function mxFor(domain) {
  try {
    const mx = await dns.resolveMx(domain);
    return mx.sort((a, b) => a.priority - b.priority);
  } catch {
    return [];
  }
}

function smtpProbe(host, emails, timeoutMs = 8000) {
  // Returns { email: code } for RCPT TO responses; never sends DATA.
  return new Promise((resolve) => {
    const res = {};
    const sock = net.createConnection(25, host);
    const queue = [
      "EHLO verifier.local",
      "MAIL FROM:<probe@verifier.local>",
      ...emails.map((e) => `RCPT TO:<${e}>`),
      "QUIT",
    ];
    let step = -1, buf = "";
    const done = () => { sock.destroy(); resolve(res); };
    sock.setTimeout(timeoutMs, done);
    sock.on("error", done);
    sock.on("data", (d) => {
      buf += d.toString();
      if (!/\r?\n$/.test(buf) || /^\d{3}-/m.test(buf.split(/\r?\n/).filter(Boolean).pop() ?? "")) return;
      const code = parseInt(buf.slice(0, 3), 10);
      if (step >= 2 && step < 2 + emails.length) res[emails[step - 2]] = code;
      buf = "";
      step++;
      if (step < queue.length) sock.write(queue[step] + "\r\n"); else done();
    });
  });
}

const PUBLISHED_FILE = path.resolve(here, "../data/published-emails.json");
const published = fs.existsSync(PUBLISHED_FILE) ? JSON.parse(fs.readFileSync(PUBLISHED_FILE, "utf8")).addresses : [];
const RANK = { published: 0, pattern_confirmed: 1 };

async function main() {
  const results = [];
  const hits = { checked: 0, top1: 0, top3: 0, any: 0, misses: [] };
  for (const s of startups) {
    const mx = await mxFor(s.domain);
    const prov = provider(mx);
    let catchAll = null;
    for (const f of s.founders) {
      const cands = candidates(f.name, s.domain);
      let smtp = null;
      if (SMTP && mx.length) {
        const random = `zz${Math.random().toString(36).slice(2, 10)}@${s.domain}`;
        smtp = await smtpProbe(mx[0].exchange, [random, ...cands.map((c) => c.email)]);
        if (Object.keys(smtp).length) catchAll = smtp[random] === 250;
      }
      const scored = cands.map((c) => {
        let conf = c.prior;
        let status = "unverified";
        if (!mx.length) { conf = 0; status = "no_mx"; }
        else if (smtp && smtp[c.email] !== undefined) {
          if (catchAll) status = "catch_all";
          else if (smtp[c.email] === 250) { status = "valid"; conf = 0.95; }
          else if (smtp[c.email] >= 500) { status = "invalid"; conf = 0; }
        }
        return { ...c, confidence: Math.round(conf * 100) / 100, status };
      }).sort((a, b) => b.confidence - a.confidence);

      // Published addresses for this founder rank first; work-domain ones ahead of personal or old ones.
      const mine = published.filter((x) => x.startupId === s.id && x.founder === f.name);
      const extra = mine.map((x) => {
        const offDomain = !x.email.toLowerCase().endsWith(`@${s.domain}`);
        return {
          email: x.email.toLowerCase(), pattern: patternOf(x.email, f.name) ?? "published", prior: 0,
          confidence: offDomain ? 0.9 : 0.97, status: "published",
          source: x.source, sourceType: x.sourceType, foundOn: x.foundOn, ...(offDomain ? { offDomain: true } : {}),
        };
      }).sort((a, b) => b.confidence - a.confidence);

      // Score the plain guesser against each published work-domain address, before merging.
      for (const x of extra.filter((e) => !e.offDomain)) {
        const order = cands.map((c) => c.email);
        const at = order.indexOf(x.email);
        hits.checked++;
        if (at === 0) hits.top1++;
        if (at >= 0 && at < 3) hits.top3++;
        if (at >= 0) hits.any++; else hits.misses.push(`${x.email} (${x.pattern})`);
      }

      // No published address of their own: a colleague's published address at this domain fixes the pattern.
      if (!extra.some((e) => !e.offDomain)) {
        const peer = published.find((x) => x.startupId === s.id && x.founder !== f.name && x.email.toLowerCase().endsWith(`@${s.domain}`) && patternOf(x.email, x.founder));
        if (peer) {
          const pat = patternOf(peer.email, peer.founder);
          const email = `${fill(pat, nameParts(f.name))}@${s.domain}`;
          extra.push({ email, pattern: pat, prior: 0, confidence: 0.8, status: "pattern_confirmed", confirmedBy: { email: peer.email.toLowerCase(), founder: peer.founder, source: peer.source } });
        }
      }
      const seen = new Set(extra.map((e) => e.email));
      scored.splice(0, scored.length, ...extra, ...scored.filter((c) => !seen.has(c.email)));
      scored.sort((a, b) => (RANK[a.status] ?? 2) - (RANK[b.status] ?? 2) || b.confidence - a.confidence);
      results.push({
        startupId: s.id, company: s.name, domain: s.domain, founder: f.name,
        mxProvider: prov, mxHosts: mx.slice(0, 2).map((m) => m.exchange), catchAll,
        best: scored[0], candidates: scored,
      });
    }
    process.stdout.write(`${s.domain.padEnd(22)} ${prov}\n`);
  }
  const count = (st) => results.filter((r) => r.best.status === st).length;
  const stats = {
    publishedFounders: count("published"),
    publishedOnWorkDomain: results.filter((r) => r.best.status === "published" && !r.best.offDomain).length,
    patternConfirmedFounders: count("pattern_confirmed"),
    guessOnly: results.length - count("published") - count("pattern_confirmed"),
    bySourceType: published.reduce((m, x) => ({ ...m, [x.sourceType]: (m[x.sourceType] ?? 0) + 1 }), {}),
    guesserVsPublished: { checked: hits.checked, top1: hits.top1, top3: hits.top3, anyOf9: hits.any, misses: hits.misses },
  };
  fs.writeFileSync(OUT, JSON.stringify({ generatedAt: new Date().toISOString(), smtpChecked: SMTP, stats, results }, null, 2));
  const withMx = results.filter((r) => r.mxHosts.length).length;
  const pct = (n) => (hits.checked ? `${Math.round((n / hits.checked) * 100)}%` : "n/a");
  console.log(`\n${results.length} founders across ${startups.length} startups; ${withMx} on domains with working MX. Wrote ${path.relative(process.cwd(), OUT)}`);
  console.log(`Published: ${stats.publishedFounders} founders (${stats.publishedOnWorkDomain} on the work domain). Pattern confirmed: ${stats.patternConfirmedFounders}. Guess only: ${stats.guessOnly}.`);
  console.log(`Pattern guesser vs ${hits.checked} published work addresses: top-1 ${hits.top1} (${pct(hits.top1)}), top-3 ${hits.top3} (${pct(hits.top3)}), anywhere in 9 ${hits.any} (${pct(hits.any)}).`);
  if (hits.misses.length) console.log(`Missed entirely: ${hits.misses.join(", ")}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
