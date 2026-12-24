# Connecting other systems

## What the organization probably has
From our notes of the host's welcome thread (read 2026-12-20, not re-read for this document): PetFinder keeps its own donor records and re-contacts donors, and shelters' records vary and are often not digital. So plan for the lowest common denominator first: a spreadsheet.

## Recommended order
1. **CSV with column mapping** (Connect tab, works now). Export donors, and optionally their gifts, from whatever exists, even a hand-made sheet. The CRM matches your columns to its fields (English or Bahasa Malaysia headings are recognised: Nama, Emel, Jumlah, Tarikh), shows a preview and the rows it will refuse, and imports. Consent is never assumed: only a column that says yes, y, true or 1 counts.
2. **Signed webhook** (server, tested). Once there is a payment gateway or another system that can call a URL, point it at `POST /v1/webhooks/{source}`. Each gift then arrives as it happens.
3. **REST API** for spreadsheets, dashboards and scripts that read data back. Same roles as the CRM screens.
4. **Adapters** (not built) for specific vendors; contract in `server/adapters/README.md`. Vendor field names and signing schemes were not verified for this project, so read each vendor's current documentation before writing one.

## The webhook
`POST /v1/webhooks/{source}` with JSON. Headers `x-fg-timestamp` (Unix seconds) and `x-fg-signature: sha256=<hex>`, where the signature is HMAC-SHA256 of `<timestamp>.<raw body>` using `FG_WEBHOOK_SECRET`.
- No `FG_WEBHOOK_SECRET` set: 503, nothing is accepted.
- Bad signature, or timestamp more than 5 minutes off: 401.
- Same `id` from the same source twice: 200 with `duplicate: true`, nothing added.
- Donors are matched by email. New donors start with no email consent. `donor.consent_email` changes consent only when it is exactly true or false.
- Gifts need `amount` (0 to 100,000) and a 3-letter `currency`, and are stored as external gifts. Every accepted event is written to the audit log as `webhook:<source>`.
The Connect tab can build a signed `curl` command from a test secret (the secret stays in the page).

## REST API
Bearer tokens map to roles (`FG_TOKENS="admin:...,fundraiser:..."`). A token can do only what its role can do; see `docs/role-matrix.md`. Routes are listed in `openapi.json`; `sim/stage10_test.mjs` checks that each documented route exists in the server.

## Choosing and connecting an AI service
Settings, "AI provider and model tiers". Providers: Anthropic, OpenAI, DeepSeek, or a custom OpenAI-compatible HTTPS URL.
- **Two tiers.** Cheap for plain text (drafts, summaries), strong for analysis (the report narrative). The admin sets one model name per tier.
- **Keys** live only in server environment variables: `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `DEEPSEEK_API_KEY`, `CUSTOM_LLM_API_KEY`. They are never typed into the CRM and never returned by the API.
- **Anthropic** defaults are `claude-haiku-5-5` (cheap) and `claude-sonnet-5-6` (strong), with prices from the Claude API model table checked 2026-12-23. For the others you type the model names and prices; the project did not check them, and the OpenAI-compatible path was tested only against a fake server.
- **Custom URL** must be https, a public host name, no credentials, no port, no IP address; only the custom provider may change the URL.
- All earlier protections still apply: off by default, consent notice, only bucketed donor facts or redacted text, token budgets with a hard stop, audit by token counts, template fallback on any failure.
- Sending data to any provider is a transfer to a third party, possibly outside Malaysia: check the provider's terms and the PDPA rules on transfers before turning it on.

## Reports
Reports tab: Board summary, Executive one-pager, Finance detail, for 30 days, 90 days or 12 months, with the same green, yellow, red as the dashboard. Print or save as PDF, download CSV, copy as text, optional AI narrative (strong tier; mock in the static demo). Send and schedule (people with export access) go to recipients you type: your board and leaders, never donors. Sending is simulated. A schedule runs while the CRM is open; running it from the server's nightly job is not built.

## Not done
Ready-made vendor connectors, a hosted server, real payments, real email or WhatsApp delivery, and server-side scheduled reports.
