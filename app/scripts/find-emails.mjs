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

const clean = (s) => s.toLowerCase().normalize("NFKD").replace(/[^a-z]/g, "");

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

async function main() {
  const results = [];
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
      results.push({
        startupId: s.id, company: s.name, domain: s.domain, founder: f.name,
        mxProvider: prov, mxHosts: mx.slice(0, 2).map((m) => m.exchange), catchAll,
        best: scored[0], candidates: scored,
      });
    }
    process.stdout.write(`${s.domain.padEnd(22)} ${prov}\n`);
  }
  fs.writeFileSync(OUT, JSON.stringify({ generatedAt: new Date().toISOString(), smtpChecked: SMTP, results }, null, 2));
  const withMx = results.filter((r) => r.mxHosts.length).length;
  console.log(`\n${results.length} founders across ${startups.length} startups; ${withMx} on domains with working MX. Wrote ${path.relative(process.cwd(), OUT)}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
