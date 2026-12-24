# Stage 12: Tasks tab fixes (overlay on stage 11)

Changed: `staff.html` (Tasks tab), `docs/role-matrix.md`, new `sim/tasks_ui_test.mjs`, this note.
- **Select all / Deselect all** above the table apply to the rows in the current view, with a live "N selected" count. Changing view clears the selection. Bulk buttons (Complete, Hide selected for 1, 3 or 7 days, Bring back selected now) keep working. Only roles with the `tasks` permission see any of these controls.
- **Snooze (hide until)** is now its own column. Options: Not snoozed, Hide for 1 day, Hide for 3 days, Hide for 7 days. "Wake now" is renamed "Bring back now" (a button on snoozed rows, and "Bring back selected now" in bulk). The Snoozed view shows "Snoozed until <date>" under the task title.

## Evidence-based auto-close of tasks
Until now only a person closed a task. Now the system closes a task when it can point at what finished it (`FG.autoCloseTasks`, run after every simulated night, after any save in the staff page, and in the server's nightly job):
- **Thank-you task** closes when that donor's thank-you was sent or approved after the task was created.
- **Win-back or check-in call task** closes when the donor gave again, or a call was logged for them, after the task was created.
- **Team or campaign follow-up** closes when its message (team, campaign, invite or nudge) went out to that donor.
Tasks with no evidence, tasks with no donor, and tasks a person already closed are never touched. A queued message that nobody approved is not evidence, and neither is something that happened before the task existed.
An auto-closed task shows "Closed by the system, because ..." with a Reopen button. Reopening keeps it open for good (the system will not close it again). Each close is written to the audit log (`task-auto-close`) and counted in the Autonomy rate as a no-human-touch action under "Task closed on evidence". Tests: `sim/taskclose_test.mjs` and a step in `sim/tasks_ui_test.mjs`.
Changed in this part: `fg-core.js`, `staff.html`, `server/server.mjs`, `docs/autonomy.md`.

## Write note for personal-note tasks
Tasks whose title starts "Write a personal note" or matches "Thank ... by phone" get a **Write note** button (roles with `tasks` and `notes`). `FG.personalNote` drafts the note from the donor's record only: name, latest gift amount and pet, gift count, and motive (which picks the default thank-you style: love is the animal's voice, "I want my gift to count" is the shelter's voice, otherwise personal; the person can change it). It reuses the thank-you voice, adds **one bracket** for a real update that only the person can supply, and runs the same accuracy check as autonomy mode (`FG.verifyDraft`). Save is refused while the bracket is still there. Saving attaches the note to the donor's notes (`source: personal-note`), completes the task as a person's action, and writes the audit log. If the donor has no email consent the dialog says "Do not email: send as a card or by phone". Nothing is ever queued or sent from this dialog. Tests: `sim/note_test.mjs`, `sim/tasks_ui_test.mjs`.

## Inbox to tasks merged into Tasks
The separate "Inbox to tasks" tab is gone. The same reader (rules, redaction, approval, nothing uploaded) is a drawer at the top of the Tasks tab, "Add from email, meeting or call", for roles with `tasks` (coordinators keep it; viewers do not see it). Calls stays its own tab (call history) and the drawer links to it for roles with `pii`. The old `#inbox` link opens Tasks. Permissions are unchanged.
