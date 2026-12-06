# Kinship: warm cold emails to Indian startup founders

Upload your CV and Kinship finds founders of Indian startups you have something in common with: same college, same ex-employer, the sector you care about. It ranks them, explains *why* each is relevant, and drafts a short, true, personal email you review and send. Outreach is tracked on a simple pipeline.

Built for the Proofr founding full-stack internship assignment (reference: mpped.com). **Open-source models only, no API keys, $0 to run.**

**Live demo: https://kinship-khaki.vercel.app** (click *Try a sample CV*, or *See a demo* for a ready-made profile with drafts and a pipeline). The hosted version runs in template mode with a Gmail-compose fallback; run it locally with Ollama for LLM-written lines and real test sends. The demo's drafts are examples written with Claude to show the format and checked by the same grounding rules; live drafts come from the template or a local model.

- **Methodology:** [METHODOLOGY.md](METHODOLOGY.md)
- **Startup database:** [app/data/startups.json](app/data/startups.json), 46 startups, 101 founders, hand-curated from public sources
- **Founder email finder:** [app/scripts/find-emails.mjs](app/scripts/find-emails.mjs) → [app/data/founder-emails.json](app/data/founder-emails.json)
- **Mapped teardown notes:** [notes/mapped-teardown.md](notes/mapped-teardown.md)

## The flow
1. **Add your background:** upload a PDF CV (or use the sample CV), answer 3 questions, check and edit the extracted facts.
2. **Find the right people:** founders ranked by transparent commonality scores, with connection chips and a reason.
3. **Profile view:** founder background, "why you two", company card with sources, email candidates with confidence.
4. **Review and send:** template plus up to two LLM sentences that must pass grounding checks. Edit, then send a **test to yourself**.
5. **Track outreach:** six-stage pipeline, follow-up reminders, notes, CSV export, and a funnel dashboard.

## Run it locally (about 5 minutes)

Requires Node 20+.

```bash
cd app
npm install
cp .env.example .env.local   # optional, see below
npm run dev                  # http://localhost:3000
```

**Optional: local open-source LLM.** Without it the app runs in template mode and everything still works.
```bash
brew install ollama          # or see https://ollama.com/download
ollama serve &
ollama pull qwen2.5:3b       # 1.9 GB, runs on an 8 GB laptop
```

**Optional: test sending via your Gmail.** Create an app password (Google Account → Security → 2-Step Verification → App passwords), then set `SMTP_USER`, `SMTP_PASS` and `TEST_RECIPIENT` in `app/.env.local`. **Every send goes to `TEST_RECIPIENT` only, never to a founder.** Without SMTP, the "Open in Gmail" button opens a compose window: addressed to the founder if they published their address, with the To field empty otherwise. Nothing is sent until you press Send in Gmail.

**Re-run the email finder:**
```bash
cd app
node scripts/find-emails.mjs          # patterns + DNS MX (free)
node scripts/find-emails.mjs --smtp   # + SMTP RCPT probe, needs outbound port 25
```

## Stack
Next.js 15 (App Router) · React 19 · TypeScript · Tailwind CSS 4 · unpdf · nodemailer · Ollama + Qwen2.5-3B · Node `dns`/`net`. User data stays in the browser (localStorage + IndexedDB); there is no server database.

## Design
I took principles from Proofr's own site, not its look: claims backed by facts, hierarchy carried by type, one accent used only for the main action, and one memorable element. In Kinship that element is the draft, shown as a letter with the facts it relies on written in the margin. The reasoning and the tokens are in [notes/design-direction.md](notes/design-direction.md).

## Project layout
```
app/
  data/            startups.json, founder-emails.json
  scripts/         find-emails.mjs, smoke-test.ts
  src/lib/         extract.ts (CV → facts), rank.ts (matching), compose.ts (grounded drafting),
                   llm.ts (Ollama client), mailer.ts (test-only SMTP), store.tsx (browser state)
  src/app/         onboarding, people, messages, pipeline, dashboard, profile, api/*
METHODOLOGY.md     the write-up (also submitted as a Google Doc)
```
