# Autonomy mode: review by exception

**Idea.** The usual best practice is that a person reads every message before it goes out. Autonomy mode asks a different question: what if the system does the routine 98% by itself, and people spend their time on the 2% that needs judgement, on auditing a sample, and on connecting systems? Review moves from *every message* to *every exception*, plus a sampled check afterwards.

**What this is not.** Every send in this project is simulated. The accuracy check catches what rules can catch. It cannot tell whether a story is warm, whether a tone lands, or whether something is true in the real world. "98% by AI" is a target to measure, not a result. Real accuracy needs live monitoring on real traffic, and the design below exists to make that monitoring cheap and continuous.

## The five pieces

1. **Guided or Autonomous (admin switch).** *Guided* is the stage 7 to 10 behaviour: only journeys you set to Auto go by themselves. *Autonomous* makes every journey Auto unless an admin set it to Suggest or Off (Journeys and levels). The kill switch beats both. The demo ships in Guided; the server also starts Guided.
2. **Accuracy check (`FG.verifyDraft`).** Deterministic, the same answer every time. Every would-be send goes through it, whether it came from a template or from the optional AI layer. A failure turns the message into an exception with the reasons listed.
   - Only the donor's own numbers, numbers the template already carries, numbers in shelter-written text (thank-you impact line, pet note, update), and the current year.
   - The ask is within the policy limit; no unfilled `{placeholders}`.
   - No animal or shelter fact nobody wrote (surgery, age, rescue story, diagnosis and so on) unless the shelter's own text says it.
   - No legal, tax or medical claims, no guarantees, no false urgency or guilt, and your own banned-phrase list.
   - The greeting matches the donor; consent, unsubscribe, pause and quiet hours are checked again at the last moment; script matches the donor's language; length limits.
3. **Always a person (`FG.alwaysHuman`).** Complaints, anything that reads as angry, bereavement and memorial notes, hardship, gifts at or over a threshold (default: your locale's "major" amount), legal, tax or medical claims, and first contact with someone who has never given or heard from us. These are recorded with a reason code. High-value donors and low model confidence keep their older exception rules.
4. **Sampled audit.** After sending, a share of messages (default 5%, 1 to 50%) lands in the Audit queue. A person marks each Pass or Fail. The sample is chosen by a hash of the message key, so it is repeatable and cannot be gamed by timing. The **audit pass rate** needs a minimum number of reviews (default 10) before it counts. Green from 95%, yellow down to your floor (default 90%), red below. **Below the floor, every journey falls back to Suggest by itself** until an admin clears it, after which the rate restarts from zero.
5. **Autonomy ledger and tiles.** Every decision is recorded as *auto* or *human*, with a reason for each human touch. The **Autonomy rate** tile is the share of actions in the last 30 days with no human touch (green from 90%, red under 60%). The **Audit pass rate** tile sits beside it. A high autonomy rate is only good while the pass rate is high: read them together. Transactional receipts are not counted as autonomy, because they never needed a decision.

## Also done without a person
- **Task auto-close** (`FG.autoCloseTasks`, stage 12): a thank-you task closes when its thank-you is sent, a win-back call task when the donor gives or a call is logged, a follow-up when its message goes out. No evidence, no close. Shown as "Closed by the system, because ..." with Reopen, audited, counted as no-human-touch.
- **Task triage** (`FG.triageTasks`): routine open tasks get a priority (overdue becomes high) and an owner from plain keyword rules. Anything that reads as a complaint, grief or anger is left for a person and marked as such. It never closes or deletes a task.
- **Campaign calendar drafts** (`FG.calendarDrafts`): when a festival enters its planning window, a draft campaign is created. A draft never starts by itself; starting one is a person's click.

## Optional AI rewrite (server, off by default)
If an admin has switched on the AI layer **and** ticked AI drafts under Autonomy, the nightly job asks the cheap model tier to write up to 40 drafts a night from bucketed facts only (never names or exact amounts). Each draft goes through the same accuracy check; failures become exceptions and the template is never silently substituted. Budgets and the per-call cap of the AI layer still apply, and tests use a fake client, so nothing in this repo calls a model.

## Where things live
| Piece | Place |
|---|---|
| Core | `fg-core.js` section 18 (`verifyDraft`, `alwaysHuman`, `autonomousProcess`, `auditHealth`, `autonomyStats`, `triageTasks`, `calendarDrafts`), `policyLevel` in section 8 |
| Staff UI | Autopilot tab: Autonomy mode, Audit queue, Check a draft; Today tiles Autonomy rate and Audit pass rate |
| Server | `GET /v1/autonomy`, `POST /v1/autonomy/settings` and `/clear` (settings), `GET /v1/audit-queue`, `POST /v1/audit-queue/{id}`, `POST /v1/autonomy/verify` (approve); nightly job runs the pipeline |
| Tests | `sim/autonomy_test.mjs`, `sim/autonomy_ui_test.mjs`, the autonomy block in `server/test.mjs` |

## Roles
The mode switch, thresholds and the clear-downshift button need `settings` (admin). Reviewing the audit sample, running a night and checking a draft need `approve` (admin and fundraiser). Coordinators and viewers see none of it. Every change and review is in the audit log.

## What we have and have not measured
Tested: each check and each always-person rule fires on constructed cases; the pipeline never sends to a complaint, a large gift or a non-consented donor; the sample rate is close to the setting; a falling pass rate pauses journeys; the kill switch and holdout still win. **Not measured:** real accuracy on real mail, the false-block rate (the check is deliberately strict, so it will hold back some good drafts), and whether donors respond as well to automated messages. Treat the first weeks on real traffic as a measurement period: keep the sample high (20 to 50%) and lower it only as the pass rate earns it.
