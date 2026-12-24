# Sign-in, people and access (stage 14)

## What the demo does
- **Sign-in screen** on `staff.html`: one demo account per role (Ana Admin, Fay Fundraiser, Cam Coordinator, Vic Viewer) and an email box for a one-time link. The link email is simulated: it appears in Messages and a button on the sign-in page opens it.
- **No passwords exist.** None are typed, stored or checked, in the page or on the server.
- The role dropdown is now **Profile, Switch demo user (demo only)**. It changes the view without signing anyone in or out. **Sign out** is in the same menu. A session ends after a period without activity (default 30 minutes; admin sets 5 to 480 in Team and access, Sessions).
- Sign-in, sign-out, timeouts and every access change are written to the audit log.

## Team and access (admin only, permission `users`)
- **People:** name, email, role, status (Invited, Active, Deactivated), last sign-in. Invite a person (a simulated email is queued), change a role, deactivate or reactivate, remove.
- **Rules that cannot be broken:** you cannot remove, deactivate or demote yourself; there must always be one active admin; a role in use cannot be deleted; an email can have one account.
- **Roles:** the four built-in roles are templates and cannot be edited. Make custom roles by ticking permissions. Each permission has a plain-language description, sensitive ones are flagged, and a preview says which tabs the role will and will not see. Anything not ticked is hidden, not greyed out.
- **Per-person access:** add or take away individual permissions for one person. A warning appears when it gives more than the role normally has. The role template is not changed.

## Permissions
`view, pii, money, notes, tasks, edit, gift, consent, approve, campaigns, export, import, settings, audit, erase` and the new `users` (Team and access). Descriptions: `FG.PERMS` in `fg-core.js`.

## Server
- `db.access` holds people, custom roles and overrides. Endpoints: `POST /v1/auth/magic`, `POST /v1/auth/redeem`, `POST /v1/auth/signout`, `GET|POST /v1/users`, `PATCH|DELETE /v1/users/{id}`, `POST /v1/roles`, `DELETE /v1/roles/{id}` (see `openapi.json`).
- Sign-in links: random, single use, 10 minutes, only a hash is stored. The answer to "send me a link" is the same for any address. Redeeming gives a random session token (8 hours, hash stored). Deactivated people are refused and their sessions stop at once; role and permission changes apply on the next request.
- The bootstrap admin token (`FG_ADMIN_TOKEN`) and `FG_TOKENS` still work for scripts and set-up. They are not people, so they do not count as the active admin.
- `FG_DEMO_LINKS=1` returns the link in the response for tests. Never set it in production.

## For a real deployment
Use your organization's **single sign-on (Microsoft 365 or Google)** or the emailed one-time link. Do not build your own password storage. Put the server behind HTTPS, send the link with a real mail service, and end the session on the server as well as in the browser. This demo keeps the people list in the browser; the server version keeps it in `db.access`.

## Honest limits
The browser demo's sign-in is a demonstration, not security: anyone with the page can read the local data. Real protection comes from the server checks above. Role x endpoint tests are in `server/test.mjs`.
