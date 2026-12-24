# Inbox to tasks (now a drawer inside the Tasks tab): connector design (email, Teams meetings, phone calls)

**Nothing is connected in the demo.** No mailbox, Teams tenant or phone platform is read. Staff paste text (or load synthetic samples shipped in `staff.html`), and a local rules-based reader in the browser proposes tasks, notes, leads and donor signals. There is no AI model and no upload. The pasted text is discarded after the person approves or dismisses the proposals. This document describes how real connectors could feed the same reader. **Vendor API names, scopes and limits below are from memory and must be checked in each vendor's own current documentation before building.**

## What the reader does (built and tested: `sim/inbox_test.mjs`)
- Finds action items ("I'll call...", "can you...", "action item:"), the person they are for, and due phrases ("by Friday", "next week", "in 3 days", "Jan 5").
- Matches donors only by exact email or an unambiguous full name. A name shared by two donors is never matched.
- Flags donor signals (stop emailing, moved, change to a pledge, complaint, sensitive news) with the quoted sentence. A signal changes nothing until a person confirms. Confirming can withdraw email consent and pause automated messages for that donor; it can never grant consent.
- Calls: a word-list sentiment label (positive, neutral, mixed, negative) shown with the phrases behind it, plus lead phrases (monthly giving, volunteer, sponsor, employer match, adopt or foster). Labelled as a guess that can be wrong. Negative tone or a complaint suggests a call-back task and pauses automated messages to that donor until a person clears the pause. It never decides anything else about a person.
- Quoted replies and headers are ignored. Small talk is not a task.

## Principles for any real connector
1. **Least privilege, read-only.** Read scopes only; never send, delete or modify mail, meetings or calls.
2. **Per-person consent.** Each staff member connects their own mailbox or calls. Nobody can connect someone else's. Staff see only their own team's calls.
3. **Only known donors.** Messages and calls not tied to a donor record are dropped at ingest, unread beyond matching. The server already refuses to store items without a known donor (`POST /v1/inbox/items`, `POST /v1/calls`).
4. **Store the extraction, not the message.** Keep the proposed action, the label, and a short quote (at most 200 characters) plus source and date. Never store raw email bodies, transcripts or audio.
5. **A person approves.** Extracted items are proposals; staff edit and approve each one. Signals need explicit confirmation.
6. **Retention and erase.** Default 90 days for calls, leads and quotes (the nightly job purges them). Admin can erase all inbox-derived data (`DELETE /v1/inbox`) and a donor erase removes their calls and leads. Staff can disconnect their own connection at any time; an admin can disconnect anyone.
7. **Audit.** Every connect, disconnect, ingest and erase is logged.
8. **Personal mail stays personal.** Filter by sender or recipient domain and by donor match; do not read mail that is not about donors. Tell staff exactly what is read.

## Email: Microsoft 365 (Microsoft Graph) and Gmail
- **Microsoft Graph:** delegated, read-only mail permission (Mail.Read), signed in by the staff member. Prefer delta queries on the Inbox and Sent folders and fetch only messages whose sender or recipient is a known donor email. Application-wide mailbox access should be avoided; if an organization insists, restrict it with an application access policy to named mailboxes.
- **Gmail:** read-only scope (gmail.readonly). Google treats mail read scopes as restricted and can require a security assessment for apps that serve other organizations; an internal-only app for one Google Workspace organization is simpler. Verify in Google's current policy.
- Push notifications or polling every few minutes; no historical backfill beyond what the staff member chooses.

## Teams meeting transcripts
- Microsoft Graph exposes online meeting transcripts to apps with the right permission, but access normally needs a **tenant administrator's consent** and often a policy that lets the app read transcripts for specific users. Transcription must be turned on for the meeting, and attendees are told it is on (Teams shows a notice).
- Fetch the transcript only for meetings the connecting staff member organized or attended and where a donor is mentioned by name or email. Extract actions, then discard the transcript.

## Phone calls (RingCentral-style call platforms)
Applies to a call center platform such as RingCentral or an equivalent. **Check the vendor's current developer documentation for call log, recording and transcript APIs, webhooks, scopes and plan limits; this section names no endpoints on purpose.**
- **How data could arrive:** the platform's API or webhooks give a call record (time, caller number, agent, team) and, if the plan offers it, a transcript or a recording. Prefer the platform's own transcript so audio never leaves it. If only audio exists, a separate transcription service would add a processor to the privacy review and cost.
- **Recording consent.** Rules differ. Some US states and other countries need **all parties** to consent to recording; others need one party. GDPR and UK PECR apply to recordings of EU and UK callers. Play a clear notice at the start of the call ("this call may be recorded and analysed to improve our service"), offer a way to opt out, and do not analyse calls where the caller declined. Get legal advice for each country you take calls from.
- **No raw audio stored by Fur Good.** Keep the extracted action, the sentiment label, lead types and one short quote.
- **Matching callers to donors** by phone number needs a phone field and a lawful basis to hold it; the demo matches by name or email spoken or typed in the transcript only.
- **Team scoping.** Staff see only calls of their own team. The call record carries a team field; the server and sign-in must enforce it (the demo only filters the view).
- **Sentiment caution.** Word-list sentiment misses sarcasm, accents, transcription errors and context. Use it to prompt a human call-back, never to score a person, rank staff or decide who gets messages. Evaluate it against human-labelled calls before relying on it. Do not infer protected characteristics.
- **Leads.** A caller asking how to give monthly, volunteer, sponsor, match through an employer, adopt or foster is a warm, caller-initiated lead. Store the lead with its quote and follow up by a person.

## What a real deployment needs
- Tenant admin consent (Microsoft) or Workspace admin approval (Google), and an app registration owned by the organization.
- A data processing agreement with each processor (mail host, call platform, any transcription service) and an updated privacy notice that says email, meetings and calls may be read to create tasks.
- A documented legal basis per country (for example legitimate interests with a balancing test, or consent), a retention schedule, and a process for access and deletion requests.
- Secure token storage (refresh tokens encrypted, per user), revocation on staff exit, rate-limit handling, and monitoring.
- Staff communication and a way for them to see and delete what was extracted from their own mail.
- Realistic cost: Graph and Gmail reads are normally free within quotas; transcription services and call-platform AI features may cost per minute or per seat.
