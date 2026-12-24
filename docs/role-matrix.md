# Who sees and can do what (staff.html and the server)

Rule: if a role cannot act on something, it is not shown. No greyed-out buttons, no tabs, cards, forms or columns the role cannot use. The page does the hiding; the **server enforces the same table** and never relies on the page (`server/test.mjs` checks every role against every endpoint; `sim/roles_ui_test.mjs` checks the page).

## Permissions per role (`FG.ROLES` in fg-core.js)
| Permission | Meaning | Admin | Fundraiser | Volunteer coordinator | Viewer |
|---|---|:-:|:-:|:-:|:-:|
| view | open the app, names, task lists, aggregate numbers | yes | yes | yes | yes |
| pii | see email addresses and contact details | yes | yes | no | no |
| money | see gift amounts, totals, donor segments, campaign money | yes | yes | no | yes |
| notes | read and write donor notes | yes | yes | yes | no |
| tasks | create, complete, snooze tasks; use Inbox to tasks | yes | yes | yes | no |
| edit | add or edit donors, add prospects and calls, leads | yes | yes | no | no |
| gift | record offline gifts | yes | yes | no | no |
| consent | change consent, confirm a donor signal, clear a pause | yes | yes | no | no |
| approve | approve messages, drafts and exceptions; see Messages and Autopilot queues | yes | yes | no | no |
| campaigns | create, edit, archive campaigns | yes | yes | no | no |
| export | download donor CSV | yes | yes | no | no |
| import | import donors and prospects (CSV) | yes | no | no | no |
| settings | autopilot levels, guardrails, kill switch, simulations, org settings, demo reset | yes | no | no | no |
| audit | read the audit log | yes | no | no | no |
| erase | erase a donor, erase all inbox-derived data | yes | no | no | no |

**Changes from before (please review):** the coordinator no longer has `edit` (could add and edit donors and see everything) and now has only `view`, `tasks`, `notes`. The viewer now has no emails. Fundraisers no longer see policy, kill switch, levels, guardrails, imports, audit or settings.

## Tabs each role sees
| Tab | Needs | Admin | Fundraiser | Coordinator | Viewer |
|---|---|:-:|:-:|:-:|:-:|
| Today | view (content differs by role, below) | yes | yes | yes | yes |
| Autopilot | approve | yes | yes (queues only) | no | no |
| Donors | view | full | full, no erase | names, tags, notes, tasks | names, segments, amounts; no emails |
| Tasks | view | act | act | act | read only |
| Inbox to tasks | tasks | yes | yes | yes (tasks and notes only) | no |
| Calls | pii | yes | yes | no | no |
| Messages | approve | yes | yes | no | no |
| Campaigns | money | edit | edit | no | read only |
| Import / export | export | import + export | export only | no | no |
| Audit log | audit | yes | no | no | no |
| Settings | settings | yes | no | no | no |

## Today per role
- **Admin and fundraiser:** drafted approval cards (bulk approve), KPIs, my tasks.
- **Coordinator:** only their tasks: due today, overdue, coming up, and items that came from meetings and calls. No money, no emails, no approvals.
- **Viewer:** read-only KPIs and appeal progress. No tasks to act on, no personal data.

## Autopilot per role
| Item | Admin | Fundraiser |
|---|:-:|:-:|
| Status banner, digest, KPIs | yes | yes |
| Exceptions queue (approve, edit, skip) and drafts (approve all) | yes | yes |
| Run a simulated night | yes | yes |
| Warm prospects, draft first touch, do not contact | yes | yes |
| Kill switch, journey levels, guardrails, 90-day simulation | yes | hidden |
| Import prospects (CSV) | yes | hidden |

## Donor record per role
| Section | Admin | Fundraiser | Coordinator | Viewer |
|---|:-:|:-:|:-:|:-:|
| Name, tags | yes | yes | yes | yes |
| Email, profile edit | yes | yes | hidden | hidden |
| Segment, engagement, suggested ask, brief, gift history | yes | yes | hidden | yes |
| Consent and consent log | yes | yes | hidden | hidden |
| Record a gift | yes | yes | hidden | hidden |
| Notes | yes | yes | yes | hidden |
| New task | yes | yes | yes | hidden |
| Erase donor | yes | hidden | hidden | hidden |

## Server data minimisation
`GET /v1/donors`: coordinator gets `id` and `name` only; viewer gets money fields but no email; admin and fundraiser get everything. `GET /v1/donors/:id` returns brief and gifts only with `money`, notes only with `notes`, consent log only with `consent`. Outbox, actions, exceptions, prospects and the autopilot view need `approve`; calls need `pii`.

## AI layer (optional, off by default)
| Item | Admin | Fundraiser | Coordinator | Viewer |
|---|:-:|:-:|:-:|:-:|
| Toggle, consent notice, budgets, usage meter (Settings) | yes | hidden | hidden | hidden |
| Draft a thank-you or appeal for a donor (needs approve) | yes, when on | yes, when on | hidden | hidden |
| Summarize pasted email or transcript (needs tasks) | yes, when on | yes, when on | yes, when on | hidden |

When the layer is off, no AI control is shown to anyone. The server enforces the same (`/v1/llm` settings need `settings`; draft needs `approve`; summarize needs `tasks`).

## Autonomy mode (stage 11)
| Control | admin | fundraiser | coordinator | viewer |
|---|:-:|:-:|:-:|:-:|
| Guided/Autonomous switch, thresholds, clear a downshift | yes | hidden | hidden | hidden |
| Audit queue (Pass/Fail), check a draft, Autonomy and Audit tiles | yes | yes | hidden | hidden |

The server enforces the same: settings need `settings`; the audit queue, verify and the tiles' data need `approve`.

## Demo note
The role picker in the header is for demonstration. In production sign-in sets the role and the server enforces it.

## Dashboard tiles (stage 10)
Every tile declares the permission it needs. A tile whose permission the role lacks is not offered, not shown, and not saved into the layout. Organization-locked tiles follow the same rule, so locking a money tile never exposes money to a coordinator. Only `settings` (admin) can lock tiles or edit their definitions.
