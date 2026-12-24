# Fur Good Moments

An embeddable widget that turns everyday pet-lover moments into small gifts and sponsor matches for shelters and rescuers. Entry for the Kaggle hackathon PetFinder.my AI Fur Good.

- **Live demo:** https://galbers55.github.io/furgood-moments/ (payments simulated, all pets synthetic)
- **Rescuer dashboard:** https://galbers55.github.io/furgood-moments/rescuer.html. Describe a listing, see its long-stay risk, get tips from past data, rank your photos, copy a one-line embed tag, and download an anniversary reminder (.ics).

## Put it on a page
```html
<script src="https://galbers55.github.io/furgood-moments/embed.js"
        data-name="Biscuit" data-species="dog" data-age="14 months"
        data-days="30" data-photos="3" data-goal="150" data-risk="0.22"></script>
```
`data-risk` comes from the dashboard, so no server is needed. The tag inserts an iframe that resizes itself.

## What is inside
- **Moments:** gifts per pet, a 2x sponsor match on pets flagged as likely to wait, and a simulated **monthly sponsor** option.
- **Long-stay model:** LightGBM on the Adoption Prediction data. Full model AUC 0.775. A **listing-only** version (fields known when you write a listing) has AUC 0.740 and runs live in the browser as plain JavaScript (`listing_model.json`, 220 trees, 147 KB).
- **Portrait card (premium):** MobileNetV3 + ridge photo ranker as ONNX (fp16 weights, 6 MB), self-hosted runtime, runs in the browser.
- **Abuse filter:** logistic regression on simulated sessions, rate limit, per-visit cap. Synthetic validation only.
- **Sharing:** every share link carries a referral code. Counting visits across people needs a free counter endpoint (for example a Cloudflare Worker). Set `window.FG_COUNTER_URL` to enable it. In this demo nothing is sent.

## Personalization, learning A/B and donor CRM (new)
- **Personalized card:** one optional tap ("What brings you here?") plus link, time and language signals pick a visitor type. No cookies; nothing is stored unless the visitor ticks "Remember". "Why am I seeing this?" shows every signal used.
- **Learning A/B:** message, amount buttons and button wording are tested together with Thompson sampling per visitor type and a 10% control. Anonymous counts only. See `fg-core.js`.
- **Donor CRM demo:** https://galbers55.github.io/furgood-moments/crm.html (synthetic donors). Segments, BG/NBD donor scores, suggested ask, next best actions, consent-gated journeys, learning results, donor self-service.
- **Staff CRM:** `staff.html` (synthetic donors, data stays in the browser). Roles, donor records with a consent log, offline gift entry, tasks, message review queue, campaigns, CSV import/export, audit log. Notes in `docs/staff-crm.md`.
- **Autopilot:** the `Autopilot` tab in `staff.html` and `fg-core.js` section 8. Per-journey Off / Suggest / Auto, guardrails, kill switch, exceptions queue, daily digest, warm and staff-imported prospecting, 90-day what-if. All simulated. Notes and sources in `docs/autopilot.md`.
- **Visual refresh (stage 15):** sidebar navigation with icons, one warm teal and coral palette in CSS variables, org brand header, richer Donors table, Today charts, dark mode, tablet and phone layouts, and a WCAG AA scan. See `docs/stage15-changes.md`.
- **Sign-in and Team and access (stage 14):** a sign-in screen with demo accounts or a simulated one-time email link (no passwords anywhere), an admin-only page to invite people, change roles, deactivate, make custom roles and give one person extra or fewer permissions, with idle timeout and audit. See `docs/access.md`.
- **Dashboards (stage 13):** saved boards of widgets built from 17 predefined metrics (type, range, filter, prior-period comparison, colour rule with symbol and word), resizable grid, org-locked boards and admin-set metric definitions, CSV per widget, simulated digests, designed A4 print/PDF, and an organization brand (name, logo, colours) applied to reports and appeal pages. See `docs/dashboards.md`.
- **Add from email, meeting or call (a drawer inside the Tasks tab) and Calls (demo, nothing connected):** paste or load samples of emails, Teams transcripts and call transcripts; a local rules-based reader proposes tasks, notes, leads and donor signals that a person approves. Tasks tab has views, priority, reason, snooze, bulk complete and source badges. Role-based visibility: roles see only what they can use. Notes: `docs/inbox-connectors.md`, `docs/role-matrix.md`.
- **Autonomy mode (stage 11):** review by exception instead of review by message. A Guided/Autonomous switch, a deterministic accuracy check on every draft, always-a-person situations (complaints, grief, large gifts, claims, cold contacts), a sampled audit queue whose pass rate pauses journeys by itself when it falls, an autonomy-rate tile, task triage and calendar campaign drafts. Sends are simulated and real accuracy needs live monitoring. See `docs/autonomy.md`.
- **Stage 10 (first pass):** a development-director voice for thank-yous (three styles, three lengths, honest by construction), summary-row drawers on Today, Messages and Autopilot, resizable dashboard tiles with admin-locked organization tiles, green/yellow/red with symbol and word, and a public appeal page (`appeal.html`) for every campaign that feeds Autopilot and Tasks. Malaysia is the default region (RM, festival calendar, WhatsApp-first channel order, PDPA tools). A Connect tab (CSV column mapping, signed webhook, `openapi.json`), a choice of AI provider with a cheap and a strong model tier, and board and executive reports. Notes: `docs/stage10-changes.md`, `docs/campaigns.md`, `docs/malaysia-fit.md`, `docs/integration.md`.
- **Optional AI layer (off by default):** admin-only toggle in Settings; drafts and transcript summaries with Claude Haiku 5.5 called from the server only, bucketed donor facts, redacted text, token budget with hard stop, usage meter, audit, fallbacks. The static demo uses a labelled mock. Notes: `docs/llm-layer.md`.
- **Teams (peer-to-peer):** `team.html`. Start or join a team for a pet, personal share links, leaderboard, gift feed, ripple stats. Teams, members and gifts show up in the staff CRM as campaigns and fundraiser records. Notes in `docs/teams.md`.
- **Backend:** `server/server.mjs`, Node with no dependencies. `node server/test.mjs` runs the API tests; `node sim/validate.mjs` validates the donor model and the A/B engine on synthetic data. Set `window.FG_COUNTER_URL` to point the widget at a deployed server.
- **Rescuer growth kit:** post wordings, tracked links, a post tester that learns, a four-week rhythm (in `rescuer.html`).
- Research and design notes with sources: `docs/donor-system-research.md`.

## Simulated in this demo
All donors, traffic and results in the CRM and A/B demos, all payments, the sponsor match funds, monthly subscriptions, payouts and the gift table on the dashboard (it reads this browser's own simulated gifts).

## Layout
- `index.html`, `rescuer.html`, `embed.js`, `sw.js`: static site, no build step.
- `models/`, `ort/`: photo model and self-hosted ONNX runtime. `risk.json`, `listing_model.json`: scores for the demo pets and the listing model.
- `notebook/`: Kaggle notebook and scripts that train and validate every model (`listing_model.py`, `fp16_weights.py`, `botgen.py`, `botfit.py`, results notes).

## Data and rules
No requests are made to the live PetFinder.my site. The competition's starter datasets are not in this repository; they were used only inside the Kaggle notebook. Built with AI assistance (Claude).

## License
Code: MIT (see LICENSE). Documentation: CC BY 4.0.
