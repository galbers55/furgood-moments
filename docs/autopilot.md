# Autopilot: how the system raises money by itself, and where a person stays in charge

Everything here is a **simulation**: no email is sent, no payment is taken. The design shows how the work would run in a real deployment.

## The idea
Staff set rules once. A nightly job (`POST /v1/jobs/nightly`, or "Run a simulated night" in `staff.html`) then does the routine work and brings only unusual cases to a person.

| Level | Meaning |
|---|---|
| Off | Nothing happens. |
| Suggest (default for every journey) | Drafts appear for a person to approve, in bulk. |
| Auto | Sent by itself, only inside the guardrails. |

**Guardrails (set once):** email consent required (receipts excepted); unsubscribed people never contacted; at most N messages per donor per week; quiet hours in the donor's local time; daily send cap; largest ask; minimum model confidence; lifetime-giving threshold above which a person writes; excluded tags; standing 10% holdout; kill switch. **Auto-pause** if the 30-day unsubscribe rate passes the limit (needs 50+ sends) or measured lift against the holdout falls below the floor. Out-of-policy items go to the **Exceptions queue**. The server clamps every setting to a safe range and only admins can change policy.

## Journeys (11)
24-hour thank-you; impact update; invite repeat givers to give monthly; check in with quiet monthly sponsors; gentle win-back; adoption anniversary (to a pet's followers); long-stay pet appeal (to followers); year-end giving summary (receipt, no tax claims); team nudge; sponsor-match reminder (only while a real match is open, with its real end date); ask loyal supporters to invite 3 friends. Wording, amounts and send hour are learned per donor type by the existing bandit; the holdout makes results incremental.

## Prospecting (warm first, no scraping)
- **Warm:** supporters already in the file, scored from team membership, friends recruited, repeat giving with a still-engaged model, arrival through a friend's link. Next steps: invite 3 friends, monthly invitation, team lead. No outside data.
- **Cold:** sponsors and local businesses that **staff import** (CSV) with a source and a recorded legal basis. No basis, no draft. Scored for fit (category, source, named contact, local). First contact is **never automatic**: each is an exception a person approves, limited per day, and carries the source and an opt-out. A do-not-contact list is kept.
- Nothing contacts or reads PetFinder.my.

## Why these levers (sources I opened)
- Bekkers & Wiepking (2011), literature review: eight mechanisms of giving (awareness of need, solicitation, costs and benefits, altruism, reputation, psychological benefits, values, efficacy). Solicitation is the main reason people give, which is why timely, relevant asks and peer asks (invite-3-friends, teams) matter.
- Saeri et al. (2022), meta-review: most tested interventions have small effects (about r = 0.08), so the design assumes small lifts and measures them with a holdout.
- Karlan & List (2007), field experiment: a match raised revenue per letter, larger match ratios added nothing. Hence the match message appears only for a real match, with no escalation.
- Shang & Croson: suggested amounts near a donor's past gifts raised giving; very high anchors backfired. Hence asks are capped at the donor's own scale and `maxAsk`.
- Small, Loewenstein & Slovic (2007): identifiable individuals move people more than statistics, so messages name one pet and give one update.
- M+R Benchmarks 2025: about $58 revenue per 1,000 fundraising emails in 2024, and monthly giving about 31% of online revenue. Used as a sanity anchor and a reason to offer monthly gifts, not as a forecast.
- ICO guidance on PECR: electronic marketing needs consent or a narrow exemption. Hence consent gates every marketing send.
- From memory, not re-checked: Andreoni (1990) on "warm glow" as a reason for the thank-you and impact updates.

## What the simulation shows (and does not)
`node sim/autopilot_sim.mjs` (5 random worlds, 400 donors, 90 days, all journeys Auto, ASSUMED per-message lifts of 2% to 5%): expected lift about 3%, about $15 extra per 1,000 emails, unsubscribe rate about 0.2%. A 10% holdout alone read anywhere from about -15% to +155% across worlds, so a small shelter cannot judge lift quickly. These numbers follow from the assumptions in `FG.ASSUME`; they are not evidence that a real campaign will do this. Real evidence comes only from the live holdout over months.

## No dark patterns
No fake urgency or scarcity, no invented counts, no guilt framing, matches only when real, one clear unsubscribe link, quiet hours, weekly cap.

## What a real deployment still needs
1. A **legal basis per country**: GDPR and UK PECR (consent for most marketing email), CAN-SPAM (US: identification, physical address, opt-out), Malaysia PDPA (consent and notice). Ask counsel; this repo is not legal advice.
2. A **real sender**: authenticated domain (SPF, DKIM, DMARC), a bounce and complaint feed wired into the auto-pause, a delivery adapter replacing the simulated one.
3. **Payments**: gifts created only from a verified payment-processor webhook.
4. Hosting, backups, a tested erase and export process, and a person who reads the exceptions queue and the digest.
5. A look at cost: the nightly job is one small Node process and the model refit takes seconds, so running cost is dominated by the email provider.
