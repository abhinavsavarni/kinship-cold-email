# Kinship: Methodology

*A cold-emailing tool that helps students and early-career people reach founders of Indian startups they'd want to work at. Built for the Proofr founding full-stack internship assignment, using mpped.com as the reference.*

---

## Approach

**The problem as I understood it.** Cold outreach works when it is short, true and personal, and it fails when it is generic. Doing it well by hand is slow: you need to find the right people, work out what you actually share with each one, write a note that sounds like you, send it, and then remember to follow up. Mapped automates this for investment-banking recruiting. The assignment asks for the same loop (background → ranked people → profile → reviewed email → tracking) pointed at **startups in India**, with my own database of companies and founders.

**What I did first.** I signed up for Mapped and went through every screen using a fictional sample CV. A few things I learned changed my design:
- Onboarding is **CV + two or three human questions** (where you grew up, what you do outside work), and a side card shows *"What Mapped read"*. Showing the extracted facts back to the user builds trust.
- The People table puts **one "connection" chip** on each person (a shared school, employer or major). The ranking is clearly built on commonality.
- The most important finding was on the email template page. **Mapped's email is a fixed template, and only one slot, "AI: connection", is written by AI.** Everything else is deterministic. That is how it stays truthful at scale, and I copied the principle rather than the UI.
- Tracking is a funnel (Leads → Sent → Replied → Booked → Completed) plus a pipeline board.
- After upload the free tier is behind a paywall, so I studied the remaining screens from what each page rendered.

**What I built.** Kinship is a Next.js web app with five screens:
1. **Onboarding:** upload a PDF CV (or paste text, or "Try a sample CV", or "See a demo" for a ready-made profile with example drafts), answer three questions, then **check and edit the extracted facts** before anything is generated.
2. **People:** every founder in the database ranked against you, with connection chips, a one-line reason, filters (sector, city, search) and multi-select → *Draft emails*.
3. **Profile drawer:** founder background (education, past companies), a "Why you two" breakdown with the points each reason adds, the company card (what it does, why it's on my list, sources), and ranked email candidates with confidence.
4. **Messages:** the draft set as a letter, with the facts it rests on in the margin; pointing at a fact highlights the sentence that uses it, and Edit switches to an editable text box. Rewrite, copy, **Send test to me** (SMTP) or **Open in Gmail (to me)**, and *Mark as sent*.
5. **Pipeline + Dashboard:** a six-stage board (To contact → Drafted → Sent → Replied → Meeting booked → Closed), automatic stage changes on draft and send, 5-day follow-up reminders, notes, CSV export, and a funnel dashboard with "best people to contact next".

**From a minimal brief to a product.** I ordered the work by the evaluation criteria. First a flow that runs end to end on real data. Then credible founder data and an email method. Then frugality and engineering. UI polish came last. Every AI step has a deterministic fallback, so the hosted demo works even with no model running.

## Data sourcing

**What's in it.** `app/data/startups.json` holds **46 Indian startups and 101 founders**. Each entry has the company's domain, city, sectors, stage, founding year, a one-line description, *why I'd want to work there*, and source links. Each founder has their role, **education** and **previous employers**, because those are the fields that drive matching.

**How I chose the companies.** I wanted places I'd actually want to work: strong engineering culture, real technical problems, and a team still small enough that one engineer matters. I spread them across:
- **AI:** Sarvam AI, Krutrim, Composio, Emergent, Yellow.ai, Gupshup
- **Fintech:** Razorpay, CRED, Groww, Zerodha, smallcase, Navi, slice, Jupiter, Fi, Khatabook, Acko, Jar
- **Developer tools / data / SaaS:** Postman, BrowserStack, Hasura, Atlan, Hevo, Darwinbox
- **Consumer and commerce:** Zepto, Swiggy, Meesho, Urban Company, Rapido, Spinny, Licious, Rebel Foods, cult.fit, Ultrahuman, ShareChat, Pocket FM
- **Edtech:** PhysicsWallah, Unacademy, Vedantu, Scaler
- **Deep tech / climate:** Ather, Skyroot, Agnikul, Pixxel, Zetwerk, OfBusiness

**How I sourced it.** I curated it by hand from public pages only: company websites, Wikipedia and press coverage. Each company lists its sources in the app. I left a fact out unless I was confident it is publicly documented. When a founder's education isn't well documented, the field stays **empty rather than guessed**, because a wrong "fellow alum" line in an email is worse than none. A founder-level `sources` list holds the link for any fact added later. I did not scrape LinkedIn or any site against its terms. The profile drawer links to a LinkedIn *search* so the user can check a person themselves.

**Cleanup and audit.** A data pass removed entries that were roles rather than companies ("Stock trading" for Nithin Kamath, "YouTube educator" for Alakh Pandey). It also removed each founder's own company from their past employers: Zepto's founders no longer list KiranaKart and Scaler's no longer list InterviewBit. Those names now live in a `formerNames` field on the company (KiranaKart, InterviewBit, UrbanClap). Company names are normalised to one canonical name each (BCG → Boston Consulting Group, JP Morgan → J.P. Morgan), so a CV that says "BCG" still matches. The smoke test fails if any founder lists their own company or a former name of it, has a role word ("trader", "educator", "freelance"…) as an employer, has a duplicate or non-canonical company, or has no source at either founder or company level. Sriharsha Majety's past employer is Nomura, as Swiggy's own page says. I couldn't find a source for Deutsche Bank, so it isn't listed.

**Validation on the real sample.** I checked all 46 domains with live DNS MX lookups. **46/46 have working mail exchangers** (mostly Google Workspace, plus some Microsoft 365, Zoho and security gateways). The provider is stored per founder and shown in the UI.

**How I'd grow it.** Start from public, ToS-friendly lists (YC's India companies, Tracxn/Inc42 public lists, government startup registries such as DPIIT/Startup India), take founder names from company "About" pages and press, take education and prior roles from founders' own public bios, and use an LLM to *extract* (never generate) structured fields from those pages, with a human review queue for anything low-confidence.

## Email-finding method

The script is `app/scripts/find-emails.mjs`. It ran on all 101 founders, and the output is in `app/data/founder-emails.json`.

1. **Candidate generation.** For each founder × company domain, the script generates nine common patterns: `first@`, `first.last@`, `firstlast@`, `flast@`, `firstl@`, `first_last@`, `last@`, `f.last@`, `last.first@`. Each pattern carries a prior that reflects how often startup founders use it. Founders of small companies overwhelmingly use `first@` (I estimate about 55%), followed by `first.last@`.
2. **Domain check (free).** A DNS MX lookup confirms the domain accepts mail and identifies the provider. A domain with no MX gets confidence 0.
3. **Mailbox check (free if you have port 25).** The script can optionally open an SMTP conversation with the domain's MX (`EHLO` → `MAIL FROM` → `RCPT TO:<candidate>` → `QUIT`) **without ever sending DATA**, so no email is sent. A 250 reply means the mailbox exists and a 550 means it doesn't. It probes a **random address first to detect catch-all domains**: if that is accepted, every RCPT result on the domain is meaningless and the candidates are marked `catch_all`.
   - Honest result: **outbound port 25 is blocked on my network** (as on most home ISPs and clouds), so addresses that aren't published stay "pattern + MX" and are labelled *Pattern guess* in the UI. The SMTP code path exists (`--smtp`) and needs a host with port 25 open.
4. **Published addresses (done for 30 of 101 founders).** `app/data/published-emails.json` is a checked-in list of addresses each founder published, with the exact URL, the source type and the date found (6 Dec 2026). `find-emails.mjs` merges it, so the run is reproducible. **30 founders have a published address, 25 of them on the company's work domain.** By source type: GitHub commit metadata in repos the founder authored 12, a public GitHub profile 6, public filings 7 (Swiggy's own shareholder agreement, an IN-SPACe industry directory, a UN Energy Compact), the company's website 2 (Zerodha's contact page), Hacker News 2, the founder's own site 2, press 2, the company's app store listing 1, and the founder's own public channel 1. A GitHub match only counts when the account is clearly the founder's: the profile names the company, or the commit is in the company's repo, or the author name matches and the address is on the company domain. Name-only matches were rejected (a Groww "Neeraj Singh" account belongs to a software engineer; two Vedantu matches had nothing tying them to the founders). I didn't use LinkedIn, lead databases or company-registry mirrors, even where they showed an address. **Off-domain addresses** (a personal Gmail, or an old domain such as getpostman.com or pixxel.co.in) are kept and flagged in the UI.
   - **Pattern confirmed (9 founders).** When a co-founder's work address is published, the same pattern is applied to the other founders at that domain (for example Soham Ganatra → soham@composio.dev from karan@composio.dev). These rank above a guess but are labelled "Pattern confirmed", never "Published". I used founders' addresses only, not employees': Razorpay's employees use first.last while its co-founder uses shashank@.
   - **How good was the old guesser?** Against the 25 published work addresses, the pattern guesser's top pick was right **18 times (72%)**, its top 3 were also right 18 times (72%), and the right address was somewhere in its nine candidates 19 times (76%). It missed Zerodha's and Ather's `first.l@` (nithin.k@, tarun.m@), and nicknames or initials no pattern covers (harsha@swiggy.in, p@atlan.com, pulkitsir@vedantu.com).
   - **Ranking.** Wherever a "best" address is picked (the drawer, Messages, the pipeline), published beats pattern-confirmed, which beats a guess. "Open in Gmail" fills in the To field only for a published address and leaves it empty otherwise.
5. **The final safety net is a send-time bounce loop.** Send in small batches, and if a hard bounce comes back, mark that candidate invalid and move to the next pattern. Keep bounce rates under ~2% to protect sender reputation.

**Cost per 1,000 founders**

| Approach | How | Cost / 1,000 founders |
|---|---|---|
| **DIY (what I built)** | Patterns + DNS MX (free) + SMTP RCPT probe from a small VPS with port 25 open (about $5/month; Hetzner-type boxes allow it on request) | **≈ $0–5**. In practice 20–30% of domains are catch-all or tarpit (Microsoft 365, security gateways) and stay unverifiable |
| Verifier API only | Generate patterns yourself, verify the top candidate with NeverBounce / ZeroBounce (about $8 per 1,000 checks at entry tier, about $3.5–5 at volume) | ≈ $8–20 (often 1–2 checks per founder) |
| Finder + verifier SaaS | Hunter Starter $49/month for ~2,000 credits (domain search + verify) | ≈ $25–50 |
| **Recommended hybrid** | DIY first, then pay a verifier only for catch-all and unknown results (~30%) | **≈ $3–5 per 1,000** |

Prices are from public pricing pages and 2026 comparisons (NeverBounce about $0.008 per check at small volume; ZeroBounce $39 for 2,000 credits; Hunter Starter $49/month).

## Matching and personalisation

**Ranking is transparent weighted commonality, not a black box.** Every point comes with a sentence the user can read and the email can cite.

| Signal | Weight | Example reason |
|---|---|---|
| Same institution | 40 | "You and Pratyush both studied at IIT Bombay" |
| Same past employer | 35 | "You've both worked at Flipkart" |
| You worked at their startup | 30 | "You've worked at Razorpay, which Harshil co-founded" |
| Same institute family | 12 | "Fellow IIT alum: Harshil is from IIT Roorkee, you're from IIT Bombay" |
| Sector interest (max 2) | 10 each | "You're interested in Fintech, which is what Groww builds" |
| Skills fit domain | 6 | "Your LLM and RAG experience fits Sarvam AI's work" |
| Same city | 5 | "You're both in Bengaluru" |

Facts are canonicalised before comparison: "Indian Institute of Technology, Bombay", "IIT-B" and "IITB" all become **IIT Bombay**, and "Bangalore" becomes Bengaluru. A shared city on its own doesn't count as a connection in the default view.

**Fact extraction.** A deterministic extractor (dictionaries of Indian and global institutions, about 150 companies including every founder's past employer, skills and sector vocabularies, regexes) always runs. If a local LLM is available it *adds* facts the dictionaries missed. **Each LLM fact is kept only if its words actually appear in the CV text.** The user then reviews and edits everything on the "Check the facts" screen.

**How each email stays true and personal.** I took the idea from Mapped and added guardrails:
- The email is a **fixed template** (greeting, intro, ask, attachment line, sign-off). The LLM writes at most **two sentences**: the connection line and the "why this company" line.
- The model only sees **verified shared facts** plus the company description, not the raw CV or the internet.
- Each generated sentence must pass **grounding checks** or it is replaced by a template sentence:
  - it mentions the shared fact it was asked to use
  - every number appears in the input facts (blocks invented stats)
  - every capitalised name appears in the input (blocks invented schools or companies)
  - it doesn't name the recipient in the third person (a common small-model failure)
  - it is 6–40 words with no banned clichés ("passionate", "synergy", "excited to connect"…)
- The UI shows the facts each draft rests on beside the letter, and a "How it was written" note says whether it came from the template, from a local model, or is an example draft from the demo.
- Nothing is sent without the user reading and editing it.

**Design and interface.** The interface follows a short design brief ([notes/design-direction.md](notes/design-direction.md)): one ink-blue accent kept for actions and selection, Newsreader for headlines and the letter, and Public Sans for the rest. These parts carry most of the experience:

- **Match colours.** Three muted tints show what you share with a founder: college, company, or interest (sector, skill or city). They appear only on the People chips, the drawer's "What you share" rows and the letter highlights, with a key above the People table. Every tint passes WCAG AA contrast.
- **Letter linked to its facts.** On Messages the facts sit in the margin beside the letter. Pointing at a fact, or tabbing to it, highlights the sentence that uses it, and clicking a sentence highlights its fact. Editing a sentence drops its highlight instead of showing a stale one.
- **Onboarding.** The first step sits on a deep ink background with the upload area as a white sheet. The later steps and the rest of the app stay light.
- **Finding your people.** After onboarding, a 2.5-second sequence shows the CV facts one at a time, a count rising to the real number of matching founders, and real founder names next to each fact. It plays once per profile, any key skips it, and with reduced motion it shows the final state for a second without animating.
- **See a demo.** Loads a sample profile with eight example drafts and a small pipeline, so a reviewer can try the whole flow without a CV. A line on every page says it is a demo, and a real onboarding replaces it completely.
- **Keyboard and screen readers.** Everything that responds to hover also responds to keyboard focus, and nothing is shown only on hover.

## Tools and AI used

- **Coding:** Claude Code (Anthropic's agentic coding tool) as a pair programmer, for scaffolding, components and refactors, with me directing the product decisions, data curation and testing. I can walk through every line.
- **Runtime model:** **Qwen2.5-3B-Instruct** (Apache-2.0) through **Ollama**, running locally on an 8 GB MacBook. It uses JSON mode, takes about 2–4 s per draft, and needs no API keys and no per-token cost. It is swappable through `OLLAMA_MODEL` (for example `llama3.2:3b`, or `qwen2.5:7b` on a bigger machine).
- **Demo drafts:** the eight drafts behind "See a demo" are examples. I wrote their two flexible sentences with Claude to show the format, and each one passes the same grounding checks (`validate()`) as live model output. The app labels them as examples; live drafts come from the template or a local model.
- **Free and open-source libraries:** Next.js 15 / React 19, Tailwind CSS 4, `unpdf` (pdf.js) for CV parsing, `nodemailer` for SMTP, `idb-keyval` for storing the CV in the browser, `lucide-react` icons, and Node's built-in `dns`/`net` for email verification.
- **Free services:** Gmail SMTP with an app password for test sends, and DNS for MX checks.

## Tech stack and architecture

```
Browser (Next.js client)                      Next.js server (API routes, Node)
┌─────────────────────────────┐   fetch   ┌──────────────────────────────────────┐
│ Onboarding / People /       │ ───────▶  │ /api/parse-cv  unpdf → rules (+LLM)  │
│ Messages / Pipeline / Dash  │           │ /api/rank      weighted commonality  │──┐
│                             │           │ /api/draft     template + grounded   │  │ Ollama
│ State: localStorage         │           │                LLM sentences         │──┼▶ qwen2.5:3b
│  (profile, drafts, pipeline)│           │ /api/send      nodemailer → ONLY     │  │ (optional)
│ CV PDF: IndexedDB           │           │                TEST_RECIPIENT        │  │
└─────────────────────────────┘           │ /api/status    LLM / SMTP health     │◀─┘
                                          │ data/startups.json + founder-emails  │
                                          └──────────────────────────────────────┘
Offline: scripts/find-emails.mjs (patterns → DNS MX → optional SMTP RCPT) → founder-emails.json
```

**Why these choices:**
- **One Next.js app** holds the UI and API together, deploys free to Vercel, and needs no separate backend.
- **User data stays in the browser.** There are no accounts, no database server and no stored PII on my side, which is the cheapest and most private option for a single-user tool. The trade-off is no cross-device sync (see Limitations).
- **The startup database is a versioned JSON file in git.** It's small, reviewable, diff-able and fast. At scale it would move to Postgres (see "Beyond the product").
- **The local LLM sits behind a "graceful degradation" interface.** Every AI call returns `null` on failure and the caller falls back to rules or templates, so the hosted demo works without a GPU and a model outage never breaks the flow.
- **There is a hard safety rail on sending.** The server ignores the founder's address and only delivers to `TEST_RECIPIENT`, as the brief requires. The Gmail fallback only opens a compose window and never sends by itself. It fills in the To field only when the founder published their address, and leaves it empty otherwise, so nothing goes out until the user presses Send in Gmail.

## Costs

**Running it today: $0.**
- Hosting: Vercel Hobby (free) for the web app.
- AI: a local open-source model on the user's machine, with no inference cost. The hosted demo runs in template mode.
- Email sending: Gmail SMTP (free, ~500 sends/day for personal accounts).
- Email finding and verification: DNS and SMTP are free; I ran it on the full sample of 101 founders at $0.

**At scale (say 10,000 users × 50 emails/month = 500k drafts/month):**
- LLM: self-hosting an open model (Qwen2.5-7B / Llama-3.1-8B) on one rented GPU (about $0.5–1/hour, about $400–700/month) handles that comfortably, since each draft is ~250 output tokens. That is about **$0.001 per email**. A batching server (vLLM) increases throughput further.
- Data: about $3–5 per 1,000 founders for email verification (hybrid method), refreshed quarterly. 10,000 founders cost about $50 per refresh.
- Sending: users send from their own Gmail or Outlook via OAuth, so deliverability and cost stay with their mailbox. I would not run a shared sending domain for cold outreach.
- Infra: Postgres plus a small app tier, about $50–100/month.

## Limitations and trade-offs

- **The database is small (46 startups, 101 founders) and some founder bios are thin.** I chose accuracy over volume, so several founders have empty education fields and only match on sector, skills or city.
- **Most emails are still unverified.** 30 of 101 founders have an address they published themselves and 9 more have a pattern confirmed by a co-founder's published address. The other 62 are pattern guesses (about 72% right as the top pick, measured on the published ones). Published doesn't mean current: some are years old (rahul@swiggy.in is from a 2024 filing, and Rahul Jaimini has since left Swiggy; awais@pixxel.co.in is Pixxel's old domain). Port 25 is blocked on my network, so no mailbox was SMTP-verified. The probe code is there but wasn't run, and catch-all and Microsoft 365 domains can't be verified that way at all.
- **A 3B model is a weak writer.** It often fails the grounding checks, and the app then falls back to template sentences. That is the right failure mode (true but plainer), but quality improves noticeably with a 7–8B model.
- **The hosted version runs in template mode.** The free host has no GPU or Ollama. Running locally enables the LLM. A WebLLM in-browser option would bring AI to the hosted version for free, and I cut it for time. So on the hosted site a reviewer sees template drafts, or, under "See a demo", example drafts that the app labels as examples. Neither is live model output.
- **There is no reply detection.** Replies and meetings are tracked by hand on the board. Reading the inbox (Gmail API) would automate that.
- **There are no accounts or sync**, by design. Data lives in one browser; Profile → "Delete my data" wipes it.
- **I cut** follow-up and thank-you templates (only reminders exist), custom user templates, calendar booking, and the ability to ask a founder for a referral.

## Beyond the product (brownie points)

**Product: how I'd go beyond Mapped**
1. **"Warm path first".** Before cold-emailing a founder, check for mutual connections (college seniors, ex-colleagues) and suggest asking them for an intro, which converts far better than cold email.
2. **Live hiring signals.** Ingest careers pages, recent funding (a new round means hiring) and founders' public posts. Rank by *commonality × hiring likelihood*, and give the email a timely hook ("congrats on the Series B").
3. **Proof-of-work attachments.** For engineering roles, let the user attach one relevant project (a GitHub repo, a 2-minute Loom) chosen to fit the startup's stack. Founders reply to evidence more than to CVs.
4. **Sequences that respect people.** One follow-up after 5 days and a thank-you after a call, with a hard cap. Never more than two touches.
5. **Learning loop.** Track reply rate per signal type and per sentence style, and re-weight the ranking from real outcomes (does "same college" beat "same ex-employer" in India?).
6. **For Proofr specifically,** flip it into a two-sided product: founders opt in to receive *pre-qualified, well-matched* candidate notes, and Proofr's community becomes the trusted channel that replaces cold email.

**Engineering: how I'd scale it**
- Move to Postgres with `pgvector`. Matching becomes structured filters plus embedding similarity over bios, re-ranked by the transparent weights.
- Run data ingestion as a scheduled pipeline (crawl approved sources → LLM extraction → confidence scores → human review queue), version founder facts with provenance, and re-verify emails quarterly.
- Generate with a batching inference server (vLLM) running an open 8B model, with prompt caching across users and an eval suite that measures grounding-failure rate, length and cliché rate on every model change.
- Send through Gmail/Outlook OAuth from the user's own mailbox, with rate limiting, bounce handling, unsubscribe and opt-out lists, and compliance with India's DPDP Act for stored personal data.

**Direction as founder or product owner.** The moat isn't the drafting, which any LLM can do. It's **trusted, fresh, opt-in data about who is hiring** and a **reputation for high-signal outreach**. I'd focus on getting a reply-rate number we can publish ("Kinship emails get 3× the replies of generic outreach"), make founders happy to receive these emails, and use that trust to become the default way India's best early-career talent meets startups.
