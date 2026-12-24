# Stage 14 changes

Overlay on stages 12 and 13 (changed files only).

- `fg-core.js` section 20: permissions with descriptions, `users` permission, people, custom roles, per-person access, last-admin and self rules, sessions.
- `staff.html`: sign-in screen, Profile menu (Switch demo user, Sign out), idle timeout, **Team and access** tab (People, Roles, Sessions).
- `server/server.mjs`: user table, one-time sign-in links, session tokens, user and role endpoints, audit of every change.
- `openapi.json`, `docs/access.md`, `docs/role-matrix.md`, README.
- Tests: `sim/access_test.mjs`, `sim/access_ui_test.mjs`, server block in `server/test.mjs` (role x endpoint, link single use, deactivation, last admin, audit, no password stored). Older UI tests now sign in first.
