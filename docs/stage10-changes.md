# Stage 10: change list (first pass)

Built from Greg's feedback on Autopilot, Today and the thank-yous. First pass, meant to be reacted to. Done in this stage: items 1 to 4 and 8, plus the Malaysia fit, the Connect tab, AI provider choice with two model tiers, and board reports (all 10b). Nothing from the request is left undone except the items listed under Not done.

## 1. Thank-you voice
- New `FG.thankTemplate` in `fg-core.js` (section 13): three styles (personal, about the animal, about the shelter) times three sizes (standard, generous, major). Used by the 24-hour thank-you (`thanks24`), the welcome journey's first step and the Thank-yous group.
- Major gifts ($100 or more, or $250 in total) get a long letter: the gift, the donor's own history if there is one, what gifts make possible, a human line, an invitation to reply. About 125 to 155 words against 25 to 50 for a small first gift.
- Honest by construction: the only numbers are the donor's own gift and total, and no fact about an animal or shelter is invented. The shelter writes its own lines in Settings (impact, a line about the animal, a line about the shelter, signer and title). `sim/stage10_test.mjs` fails if any other dollar figure appears.
- Settings, "Thank-you voice": pick the style, preview it for a $100 gift ($320 in total, like Margaret H.), a $30 gift and a first $10 gift, and save.
- A custom template saved in Messages still wins over the voice.

## 2. Drawers
- Message groups on Today and Messages are now drawers: a summary row (name, count, "To review", how many will be emailed) that opens to Edit template, Recipients, Skip and Approve. Monthly asks, invitations to lead a team and the rest are closed until opened.
- Autopilot is one screen of summary rows: Exceptions, Prospecting (now second, no longer at the bottom), Drafts waiting, Journeys and levels, Guardrails, 90-day projection, plus the daily digest. Open all and Close all buttons.
- Today's lower sections (My tasks, Appeals) are drawers too. Ready to approve is open and its rows are closed.

## 3. Tiles
- The fixed numbers on Today are now tiles. Customize lets you resize each (S, M, L), move it earlier or later, remove it and add from a catalog (16 tiles). The layout is saved per sign-in (in this demo, per role).
- Organization tiles are locked by an admin in Settings, "Organization dashboard": they appear for everyone allowed to see them, cannot be removed or resized, show a 🔒 and carry the organization's one definition under "How this is calculated", so everyone reads the same math. Defaults: Raised in the last 30 days, Overdue tasks.
- Tiles follow the role rules: a role without `money` never sees or can add a money tile.
- Not in this pass: drag-and-drop (use the arrow buttons), tiles built from your own formula.

## 4. Colour for importance
- Green, yellow, red on tiles, drawers, campaign status and Autopilot status. Always with a symbol and a word: ✓ On track, ▲ Needs attention, ✕ Problem. Thresholds are written in each tile's definition (for example overdue tasks: green at zero, red from 4).

## 8. Campaign pages and flow
- `appeal.html`: public page per campaign, three templates, goal thermometer, share (copy, WhatsApp, email, native share), simulated gift with separate receipt and updates boxes (never pre-ticked), the thank-you shown after the gift.
- On each campaign's page in the CRM: template and match note, the link to share, and "What happens after a gift" with live numbers (gifts, Autopilot levels, thank-you drafts waiting, open tasks from the campaign).
- Gifts from the page are imported into the CRM (same browser), including a task for a person for gifts of $100 or more. See `docs/campaigns.md`, which also answers "how do campaigns work".

## Tests
`sim/stage10_test.mjs` (thank-yous, colours, public campaign data), `sim/stage10_ui_test.mjs` (tiles, drawers, appeal page and import, Playwright), plus all earlier tests unchanged and passing.

## 10b. Malaysia fit
Default region Malaysia (RM, tiers, calendar, channel order, PDPA tools, neutral copy). Details, sources and what is only an assumption: `docs/malaysia-fit.md`. New tests in `sim/stage10_test.mjs` (locale, ringgit, no visit offers, no invented amounts) and `sim/stage10_ui_test.mjs` (calendar draft, DPO, export audited).

## 10b part 2: Connect, AI providers, Reports
- **Connect tab** (admin): how data gets in; CSV import with column mapping and a preview (English or Bahasa Malaysia headings recognised, consent never assumed, refused rows listed); the REST routes; a signed-webhook test builder; a connectors table that says plainly which ones are not built. Server: `POST /v1/webhooks/{source}` (HMAC-SHA256 of timestamp and body, 5-minute window, idempotent, consent only from an explicit true or false, audited). `openapi.json` documents the routes (a test checks each exists). `server/adapters/README.md` is the adapter contract. `docs/integration.md` has the recommended order.
- **AI provider and model tiers** (Settings): Anthropic, OpenAI, DeepSeek or a custom https OpenAI-compatible URL; a cheap tier for plain text (drafts, summaries) and a strong tier for analysis (report narrative); keys stay in server environment variables and are never returned; custom URLs are validated (https, public host, no port, no IP); per-tier usage and an estimated cost from prices the admin enters. Anthropic defaults come from the Claude API model table; the other providers' model names and prices are for the admin to type and were not checked. The OpenAI-compatible path is tested against a fake server only.
- **Reports tab**: Board summary, Executive one-pager, Finance detail; 30 days, 90 days or 12 months; green, yellow, red with words; print or save as PDF; CSV; copy as text; optional AI narrative (strong tier, mock in the demo); send now and schedule to typed recipients (people with export access; never donors), simulated and audited. Erased donors' gifts are not counted.
- **Tests**: server (providers, tiers, webhook), `sim/stage10_test.mjs` (providers, CSV mapping, reports, OpenAPI), `sim/stage10_ui_test.mjs` and `sim/roles_ui_test.mjs` (roles see only the tabs they can use).

## Not done
Vendor connectors, a hosted server, real payments, real email or WhatsApp delivery, server-side scheduled reports (a schedule runs only while the CRM is open), drag-and-drop for tiles, translations.
