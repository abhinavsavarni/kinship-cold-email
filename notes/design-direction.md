# Kinship design direction

## What highfinanceresidency.com treats as good

I read the reference for principles, not for its look (black page, orange accent, Instrument Serif).

1. **Proof instead of promises.** Claims arrive with numbers attached: 90+ hours, ₹49,999, a 1% selection rate, Demo Day thresholds of 60% score and 70% attendance. Little is said that can't be checked.
2. **Type carries the hierarchy.** Large regular-weight serif headlines and a quiet sans for everything else. Few boxes, no rainbow of colours.
3. **One accent, spent on the one action.** The accent marks "Apply for the Residency" and a single phrase per headline. Everything else is greys.
4. **One action, always named the same.** "Apply for the Residency" appears five times with the same words.
5. **Selective voice.** "This room is closed-door", "Earned, not bought". It reads as a shortlist, not a catalogue.
6. **Numbers only where there is a sequence.** Modules 01–12 are numbered because they run in order.
7. **One memorable object.** The Demo Day "Admit one" ticket is the page's single piece of theatre, and the rest stays calm.
8. **Density behind disclosure.** Module details sit behind tabs and FAQs behind accordions, so a screen shows a few things at once.

## How Kinship applies them, in its own idiom

Kinship is a working tool, used for an hour at a time, not a landing page. Its subject is a student writing a short, true letter to a founder they share roots with. The vernacular I borrow is the India Post **inland letter**: pale blue paper, blue-black ink, a letter you write by hand to someone specific.

| Principle | In Kinship |
|---|---|
| Proof | Every match says *what* you share in a sentence, with the weight it earned. Every draft lists the facts it was allowed to use. Email guesses state their confidence and why. |
| Type hierarchy | Newsreader (serif) for page headlines and for the letter itself. Public Sans for the interface. No uppercase tracked labels and no mono labels. |
| One accent | Ink blue `#23398A` only on the primary action, the selected nav item and links. Match strength is shown with ink weight (medium for school or company, regular for sector, skill or city). The accent is never used for match types. |
| One action, one name | Each screen has one primary button. The verbs stay the same through the flow: **Draft emails**, **Send test to me**, **Mark as sent**. |
| Selective voice | Headlines are sentences that state where you stand: "87 founders share something with you." The default view hides people with no real connection. |
| Sequence numbering | Only the onboarding steps and pipeline stages are numbered, because they run in order. |
| One memorable object | The draft is shown as a letter on a sheet, set in the serif, with the facts it rests on written in the margin. That is the only place with a shadow or texture. |
| Disclosure | Founder background, sources and email candidates live in the person drawer, not in the table. |

## Tokens

- Paper `#EDF1F4`: app background, a cool aerogramme blue-grey
- Sheet `#FFFFFF`: panels and the letter
- Ink `#1A2233`: body text
- Graphite `#5B6475`: secondary text
- Rule `#D5DCE3`: hairlines
- Ink blue `#23398A`: the single accent
- Good `#2F6B4F` and Warn `#9A5B13`: status only

Match types get one muted tint each, a text colour on a soft background. They appear in exactly three places: the match chip on People, the "What you share" row in the person drawer, and the sentence highlight on the letter in Messages. A key above the People table says what they mean.

| Token | Text | Soft | Covers | Contrast (text on soft / on sheet) |
|---|---|---|---|---|
| College | `#6B3A6E` | `#F2E6F1` | school, school family | 7.07 / 7.53 |
| Company | `#2B5E4C` | `#E0EEE7` | company, alumni of a startup | 6.25 / 7.48 |
| Interest | `#76511A` | `#F4E9D4` | sector, skill, city | 5.89 / 7.09 |

Onboarding step 1 sits on Hero `#14204A`, the ink blue deepened. On it: white headline (15.7:1), body `#C3CBE0` (about 9:1), step labels `#9AA6C4` (6.5:1), and a light focus ring `#A9B8FF` (8.2:1), because the ink-blue ring would be 1.5:1 there. The upload area and the "What Kinship read" sheet stay white, with the normal ink-blue ring. Steps 2 and 3 and the rest of the app stay light.

Radii follow hierarchy: 6px on controls, 10px on panels, 2px on the letter sheet. There is one shadow, on the letter.

## Things I avoided on purpose

- The SaaS card kit: identical rounded cards with the same grey shadow.
- A colour per data field. Only the three match types are tinted, muted, and the key spells them out in words.
- All-caps eyebrow labels, meta strings joined with middle dots, and "→" appended to links.
- Copying the reference's dark background, orange pill buttons or Instrument Serif.
