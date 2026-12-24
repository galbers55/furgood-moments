# Stage 11: Autonomy mode (overlay on stage 10)

New: `docs/autonomy.md`, `sim/autonomy_test.mjs`, `sim/autonomy_ui_test.mjs`.
Changed: `fg-core.js` (section 18; `policyLevel` now mode-aware; `POLICY` has `mode`; `applyRun` uses a verified draft and keeps the exception code), `staff.html` (Autonomy drawers on Autopilot, two Today tiles, nightly run uses the pipeline), `server/server.mjs` (nightly pipeline, optional AI drafts, autonomy and audit-queue endpoints), `server/test.mjs`, `openapi.json`, `README.md`, `docs/role-matrix.md`.

Behaviour you can rely on: Guided mode is exactly stage 10. Nothing is sent for real. The audit queue is stored as `auditQ` (the audit log keeps its name `audit`).

Merge note: if another thread edited `README.md`, `fg-core.js`, `staff.html` or `server/server.mjs`, merge by hand.
