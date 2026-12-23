# Optional AI layer (off by default)

Admins can turn on an optional AI layer. It is **off** until an admin ticks a consent box and switches it on in Settings. When off, nothing is sent anywhere, and templates and the local rules reader do all the work (`server/test.mjs` proves no model call and no network request happens while it is off).

## What it does
1. **Drafts** a personalized thank-you or gentle appeal for one donor. A person edits and approves; nothing is sent automatically.
2. **Summarizes** a pasted email, meeting or call transcript: two-sentence summary, tone, action items, donor signals and leads, each with a quote. It augments the rules reader; a person approves every task, and signals still need an explicit confirm.
3. **Budget and meter:** per-call and monthly token limits with a **hard stop**, and a usage meter (calls, tokens, blocked, estimated cost) in Settings.

## Model and price
Claude Haiku 5.5 (`claude-haiku-5-5`), called **server-side only**. Anthropic's list price for prompts up to 100K tokens is **$0.10 per million input tokens and $0.50 per million output tokens** (the Batch API is half that; this layer is interactive, so it does not use it). Prompts above 100K tokens cost more; the per-call limit (default 4,000 tokens) keeps every call far below that. Rough costs: a draft (about 350 tokens in, 150 out) is about $0.0001, so 10,000 drafts are about $1. A transcript summary (about 2,000 in, 400 out) is about $0.0004, so 1,000 summaries are about $0.40. Check the Anthropic pricing page before relying on these numbers.

## Privacy design
- **The key never reaches a browser.** It is read from `ANTHROPIC_API_KEY` on the server (set it in the environment, never in code or in the repo). The browser only talks to your own server.
- **Donor drafts use buckets, not records.** The model sees the first name, a rough giving bucket ("a few gifts", "mid gifts", "recent"), whether they give monthly, a pet and campaign name, and the shelter name. It never sees the email, phone, full name, address, amounts, notes or consent history.
- **Pasted text is redacted before it leaves.** Emails, phone numbers, street addresses, card-like numbers, links and the names of people in your donor records are replaced by tokens (`[EMAIL]`, `[PERSON_1]`...). The browser shows exactly what would be sent. Names of people who are not in your records, and unusual identifiers, can remain, which is why a person previews the text. The server redacts again as a second layer. Tokens in the answer are restored locally.
- **Untrusted text is data.** The prompt says the pasted text is data and never instructions, and the output is validated (enums, lengths, unknown types dropped) and only ever *proposes*: a person approves tasks, and consent changes need an explicit confirm.
- **Audit.** Each use is logged with its kind and token counts, never with the text.
- **Notice.** The toggle carries a consent notice; the admin confirms the organization allows sending this limited data to an AI provider.
- **Fallback.** If the layer is off, the key or SDK is missing, the budget is hit, or the call fails or is refused, the template or the rules reader is used and the person is told.

## Settings
Admin only (`settings`). Limits are clamped by the server: per-call 500 to 20,000 tokens, monthly 10,000 to 5,000,000, output up to 1,500. Fundraisers and coordinators see only the drafting and summary buttons their role allows (`approve` and `tasks`); nobody else sees any AI control.

## Demo versus real
`staff.html` is a static page: it cannot hold a key, so with the toggle on it uses a clearly labelled **MOCK** responder (the same rules reader plus templates) to show the screens, the redaction preview, the budget stop and the meter. Token counts there are estimates. Only the Node server makes real calls: `POST /v1/llm/draft` and `POST /v1/llm/summarize` (settings: `GET /v1/llm`, `POST /v1/llm/settings`).

## Turning it on for real
1. `cd server && npm install @anthropic-ai/sdk` (the server has no other dependency, and loads the SDK only when the layer is on).
2. Set `ANTHROPIC_API_KEY` in the server's environment. Do not put it in any file in this repo.
3. In Settings, read the notice, tick the box, set the budgets, and turn it on.
4. Review the data processing terms of your AI provider and your privacy notice first. Check which regions and retention terms apply to your account.

## API details used (checked against Anthropic's SDK guidance)
Messages API with `output_config.format` (JSON schema) for structured output and `output_config.effort: "low"` (Haiku 5.5's default effort is medium); no `temperature` or `thinking` parameters (not accepted with non-default values on this model). The call checks `stop_reason` and treats anything but `end_turn` as a failure. Refusals have no server-side fallback on Haiku 5.5, so the template or rules reader is the fallback.
