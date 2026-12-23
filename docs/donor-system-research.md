# Donor psychology, CRM benchmarks and what we built from them

Documentation licensed CC BY 4.0. Code MIT. Written with AI assistance (Claude); sources below were opened and read on 2026-12-21 unless marked otherwise.

## 1. Why people give, and what that means for a widget

**Framework.** Bekkers & Wiepking (2011), reviewing 500+ studies, group the drivers of giving into eight mechanisms: awareness of need, solicitation, costs and benefits, altruism, reputation, psychological benefits, values, and efficacy ([Nonprofit and Voluntary Sector Quarterly 40(5)](https://repub.eur.nl/pub/32739)).

**What field and lab evidence says works.**

| Finding | Source | How we use it |
|---|---|---|
| One named beneficiary beats statistics; adding statistics lowered giving | Small, Loewenstein & Slovic 2007, [Stanford GSB summary](https://www.gsb.stanford.edu/insights/increase-charitable-donations-appeal-heart-not-head) | "Story" wording leads with the pet's name and one fact. Never lead with shelter-wide numbers |
| A 1:1 match raised revenue per solicitation and response rate; 2:1 and 3:1 added nothing (50,000+ prior donors) | Karlan & List 2007, [NBER w12338](https://nber.org/papers/w12338) | Match is shown only when a real sponsor match exists. We do not promise bigger multiples |
| Telling donors what another person gave raised pledges (about $13, 12% more revenue), but an anchor at the 99th percentile backfired | Shang & Croson, [Wharton summary](https://knowledge.wharton.upenn.edu/article/raising-the-bar-the-role-of-social-information-in-charitable-giving/) | Suggested ask = the donor's own median, nudged one step, capped at their 90th percentile. Amount buttons are an A/B-tested set, not an inflated anchor |
| Across 21 systematic reviews (1,339 studies, 2.1M participants) the most robust levers were: emphasize individual beneficiaries, make donations visible, describe impact, tax-deductibility. Average effect r = 0.08 | Saeri et al. 2022, [LSE working paper](https://ideas.repec.org/p/ehl/lserod/115157.html) | Our four wordings are exactly these levers. The small average effect is why we measure against a holdout instead of assuming a lift |
| Online benchmark: $58 per 1,000 fundraising emails (2024, down 10%); monthly giving was 31% of online revenue | [M+R Benchmarks 2025](https://2025.mrbenchmarks.com/key-findings.html) | Monthly sponsorship is the retention backbone; email volume is not a growth plan, so journeys are few and capped |

Not re-read this session: Andreoni (1990) on "warm glow" giving, cited from memory in the gratitude persona's rationale.

## 2. What we learn about a visitor, and what we do not

Signals used **without storing anything**: link they arrived by (friend share, email, campaign), local time of day, language, screen size, whether the pet is long-waiting or has an anniversary. Plus one optional tap, "What brings you here?" (zero-party data the visitor volunteers). That tap maps to the mechanisms above:

| Visitor says | Persona | Mechanism |
|---|---|---|
| I just love animals | heart | altruism, empathy |
| I adopted or fostered | gratitude | values, psychological benefits |
| I want my gift to count | impact | efficacy, awareness of need |
| Just looking | quick | low cost, low commitment |
| (arrived by a friend's link) | social | solicitation, reputation |

**Cookies.** The widget sets none. Under UK PECR, storing or reading anything on a device needs consent unless exempt, "whether or not ... personal data" is involved ([ICO](https://ico.org.uk/for-organisations/guide-to-pecr/guidance-on-the-use-of-cookies-and-similar-technologies/how-do-the-cookie-rules-relate-to-the-gdpr)), and that covers localStorage too. So everything non-essential stays in memory unless the visitor ticks "Remember my choices on this device". Do Not Track / Global Privacy Control stops any event leaving the browser. A donor record exists only when someone types an email at checkout; receipt consent and marketing consent are separate boxes, marketing unticked by default. Gifts and monthly state the visitor asked for are kept as before.

## 3. Learning A/B engine

Three experiments run at once: **message** (story, impact, social, match), **amount buttons** (low, mid, high ladders) and **button wording**. Each visitor gets one arm of each, chosen by Thompson sampling per visitor type, with partial pooling so rare types borrow strength from everyone, and **10% held out on a standard control** to measure the true lift. Only anonymous counts (type, arms shown, gift or not, amount) are collected. Arms are honest by construction: no fake urgency, no invented counts, "social" only when the visitor really arrived via a friend, "match" only when a match exists.

**Validation (synthetic by necessity; `node sim/validate.mjs`).** 12,000 simulated visitors, 20 seeds, assumed response rates: the engine earned 26.8% more than a fixed equal split and finished 18.9% below an all-knowing oracle; measured lift against its own holdout averaged 18.8% (sd 13.5 points, so a single run is noisy). Only about a quarter of late traffic was on near-best versions, so learning is slow with five visitor types and thin conversion. Real effects will be smaller and the true values are unknown until real traffic exists.

## 4. The three CRMs studied

Vendor pages are marketing; claims below are what the vendors say they ship, read from their own documentation or newsroom, with no hands-on testing.

| | Blackbaud Raiser's Edge NXT | Salesforce Agentforce Nonprofit (was Nonprofit Cloud) | Bloomerang |
|---|---|---|---|
| Fit | Large and mid-size, major gifts, deep reporting | Any size with an admin; highly configurable | Small teams; retention focus |
| Core | Constituent records, major-gift pipeline and moves management, portfolio tracking | Donor, program, case and grant data in one place; workflows; app ecosystem | Giving history, interactions, groups, email, volunteers |
| AI | Strategy Assistant (compares your metrics to peers) and Cultivation Assistant (predictive insights and recommendations for major-gift work), Prospect Insights, [per Blackbaud help](https://webfiles-sc1.blackbaud.com/files/support/helpfiles/rex/content/bb-assistants.html) | Donor Engagement Agent (pre-meeting brief: propensity to give, history, relationship; voice-note logging), Donor Support Agent (portal: update card, resend receipt), [per Salesforce](https://www.salesforce.com/news/stories/nonprofit-fundraising-agents/) | Predictive scores (next gift, recurring, major-gift readiness, recurring lapse risk), Optimal Ask Amount, daily Recommendations, ProspectAI research; "nothing reaches a donor automatically", [per Bloomerang](https://bloomerang.com/solutions/know-your-next-best-ask) |
| Cost note | Priced by number of constituents | Higher than purpose-built platforms; needs configuration | Aimed at tight budgets |

Comparison framing for all three from [Blackbaud's own buyer's guide](https://www.blackbaud.com/industry-insights/glossary/best-fundraising-software-of-2026-compare-top-solutions-for-nonprofits), which ranks its own product first; treat as promotional. DonorPerfect and Virtuous (marketing automation) were skimmed only.

**What they have in common, and what we took:**

| Capability | Big-CRM version | Ours |
|---|---|---|
| One record per supporter | constituent / contact | donor + gifts + consent + motive + source (`fg-core.js`, `server.mjs`) |
| Predict who is still engaged / will give | Bloomerang Predict, RE NXT insights | BG/NBD model (Fader, Hardie & Lee 2005), refit nightly, no data science team needed |
| Suggested ask | Bloomerang Optimal Ask | own median, one step up, capped at p90 |
| Next best action | Bloomerang Recommendations, RE NXT Cultivation | ranked daily list with plain-English reason |
| Pre-contact brief | Salesforce Donor Engagement Agent | deterministic template brief, free to run, always explains itself |
| Donor self-service | Salesforce Donor Support Agent | signed link: gifts, cancel monthly, export, erase |
| Journeys / automation | Bloomerang Journey Automation, Virtuous | welcome, monthly care, gentle win-back, anniversary; consent, 1/week cap, quiet hours |
| Human in the loop | Bloomerang approval step | all messages land in a review queue; a delivery adapter sends after approval |

We **deliberately skipped** wealth screening and prospect research (privacy and cost), and large language model writing (running cost is scored in this competition). An LLM drafting step can be added behind the same review queue.

## 5. Marketing on top

Automated: welcome and thank-you within 48 hours, a day-7 impact update, a day-21 monthly invitation, monthly-sponsor care, win-back for lapsing donors, adoption anniversaries (the competition host says adopter contact is often missing, so anniversaries target rescuers and followers), friend-share links with source tracking, and the learning A/B on the widget. For rescuers: three post wordings per pet, a tracked link per channel, a post tester that learns which wording their followers respond to, and a four-week content rhythm.

## 6. Limits and what is simulated

- All donors, gifts, traffic and results in the demo are synthetic. No real donor data was used.
- No email is delivered; no payment moves. A production gift must come from a verified payment-processor webhook.
- BG/NBD was checked by recovering parameters and predicting a holdout window on data it was generated from. That shows the code is right, not that real donors behave this way. Refit on real data before trusting the scores.
- Check local law before going live (GDPR/PECR, CAN-SPAM, Malaysia PDPA, tax-receipt rules). Each rescuer is the controller of their own donor list.
- Running cost estimate (assumption, unmeasured): static hosting is free; events are ~200 bytes each, so 1,000 monthly users is well under 1 MB of writes; a free serverless tier or a $5 server covers it.
