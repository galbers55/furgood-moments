# Staff CRM (staff.html)

Documentation CC BY 4.0, code MIT. Demo with synthetic donors; everything stays in the browser (localStorage key `fg_staff_v1`). No email is sent, no payment moves.

## What staff can do
| Area | Features |
|---|---|
| Today | Suggested actions ranked by expected value, each with a plain-English reason and a "Make task" button; overdue tasks; counts |
| Donors | Search, filter by segment and consent, add donor (duplicate email check), edit name, email and tags |
| Donor record | Brief (gifts, still-engaged chance, suggested ask), consent with a required "how did they agree" reason and a log, offline gift entry (cash, check, event) with campaign and date, notes, tasks, timeline, admin-only erase |
| Tasks | Assign to a role, due date, mine / everyone / overdue / done |
| Messages | Rules plan thank-you, monthly-care and win-back emails into a review queue; staff edit, approve or reject; only donors with email consent, one per week, no quiet hours; "sent" is simulated |
| Campaigns | Goal and raised per appeal; every gift carries a campaign |
| Import / export | CSV import (email required, blank consent means no consent, duplicates skipped); export defaults to consented donors only; spreadsheet formula injection is defused; exports are logged |
| Audit log | Who did what (admins only) |

## Round 2 changes
- **Today** is a dashboard of drafted approval cards (thank-yous, monthly asks, personal notes, sponsor check-ins, team invitations). Each card shows a shared template, a preview of three sample recipients, an editable template, a recipient list with per-person customization, and one button to approve the whole group. Donors without email consent become call tasks instead of emails.
- **Messages** uses the same cards for the rule-planned journeys, one card per kind of message rather than one per donor.
- **Campaigns** are clickable: results, edit, archive, create, and send an appeal to a segment. Team campaigns come from `team.html`.
- Seeded synthetic data: tasks, notes, campaigns, teams, activity.

## Roles
admin (everything), fundraiser (donors, gifts, consent, approve messages, tasks, campaigns, export), coordinator (view, edit donor details, tasks), viewer (read only). The demo has a role picker; the server (`server/server.mjs`) enforces the same table from `fg-core.js` with bearer tokens set in `FG_TOKENS`, e.g. `FG_TOKENS="fundraiser:...,viewer:..."` plus `FG_ADMIN_TOKEN`. Tokens come from the environment only. Single-token roles are a starting point; use real sign-in (SSO or magic links) for a shelter with several staff.

## Server additions
`POST /v1/donors/:id/notes|consent|gifts`, `DELETE /v1/donors/:id`, `GET|POST /v1/tasks`, `POST /v1/tasks/:id/done`, `POST /v1/outbox/:id/approve|reject` (approval re-checks consent), `GET /v1/audit`. Covered by `node server/test.mjs`.

## What a real deployment still needs
Real authentication and per-person accounts, an email delivery adapter that honors the review queue, a payment-processor webhook as the only source of online gifts, backups, and a legal check (GDPR/PECR, CAN-SPAM, local data-protection and tax-receipt rules). Each shelter is the controller of its own donor list.
