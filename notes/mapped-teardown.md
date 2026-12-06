# Mapped (mpped.com) teardown — 6 Dec 2026

Signed up with a fresh account and uploaded a fictional sample CV (samples/Arjun_Mehta_Sample_CV.pdf).
After upload, the free account is paywalled ("Start Pro to continue", $35.99/wk, $49.99/mo, $112.49/3mo),
but the pages render underneath, so the flow below is from the DOM of each route.

## Information architecture (left sidebar)
Dashboard · People · Pipeline · Messages (Drafts / Outbox) · Meetings · Profile · Settings (email template, plan, account)
Sidebar counters: To contact / Drafted / Contacted.

## 1. Onboarding — "Add your background" (/app/profiler)
- Step 1: "Hey, upload your resume." Drag-and-drop PDF, < 5 MB.
- Step 2: "Where did you grow up, and where did you go to high school?" (two fields)
- Step 3: "What do you spend real time on outside school or work?" (free text)
- Side card: "What Mapped read — facts from your resume and answers show up here." (extracted facts are shown back to the user)
- Profile page later nudges: "Finish setting up your profile — answer a few questions and review your resume to get personalized rankings."

## 2. People — ranked list (/app/people)
- "10 ranked" on free (landing page claims 24,478 ranked / 20,000+ bankers).
- Two views: Table and Dossier.
- Table columns: Rank · Person · Role · Firm · Group · Location · University · **Connection**
- Connection = the single strongest shared fact, shown as a chip. With my sample CV:
  Zepto (shared ex-employer), IIT (shared college family), Goldman Sachs (shared ex-employer),
  "Computer Science and Engineering" (shared major), "B.Tech" (shared degree).
  -> ranking is commonality-based: employer > school > major/degree, roughly.
- Multi-select rows -> "Generate emails" (bulk), "View all drafts".
- Clicking a row opens ?person=<uuid> — profile panel (LinkedIn-style experience + education, "+2" more connections).

## 3. Profile view
Name, title at firm, location, connection chips (+N), Experience timeline (role, firm, dates, group),
"Show more experience", Education (school, degree, years, activities).

## 4. Messages — Drafts / Outbox (/app/inbox/drafts)
- Generation is async ("Your emails are generating… we'll notify you"), can cancel.
- Each draft: Subject + body + resume attachment + "Schedule send".
- **Email template** (/app/settings/email-template) — key insight: the email is a fixed template with
  variables, and only ONE slot is AI-written:
  ```
  Subject: {Your subject headline} Interested in {Their group and firm}, short
  Hi {Their first name},
  I hope all is well. My name is {Your full name}, and I'm {Your introduction}.
  {AI: connection, medium}
  Would you be open to a 15-20-minute call to discuss your experience in {Their group and firm}? ...
  {You attached a resume} I've attached my resume for reference.
  Signature
  ```
  Tabs: Outreach · Follow-ups · Thank-you notes. Custom templates are Pro.
  -> This is how they keep emails "true": the LLM only writes the one connection sentence, grounded in a
     known shared fact; everything else is deterministic.

## 5. Tracking
- Pipeline (/app/pipeline): "relationship board", search, filters by Firm and Stage.
- Dashboard funnel: Leads -> Sent -> Replied -> Booked -> Completed; activity heatmap (12 months);
  "People contacted each week"; coffee-chat weekly goal.
- Meetings (/app/meetings): calendar Month/Week/List; statuses Booked/rescheduled, Completed, No-show, Cancelled.

## Takeaways for our build (India startups)
- Keep: CV upload -> visible extracted facts -> 2-3 questions; ranked table with a "connection" chip and a reason;
  profile drawer; template + single grounded AI sentence; pipeline stages; funnel dashboard.
- Change: pool = Indian startups + founders (own database); ranking signals adapted (college, ex-employer,
  sector interest, city, skills/stack, founder's background); reason shown in words, not only a chip.
- Improve: show *all* matched facts with evidence, let the user see/approve facts before drafting,
  email confidence badge per founder, follow-up reminders.
