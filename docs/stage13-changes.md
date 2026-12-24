# Stage 13 changes

Overlay on stage 12 (changed files only).

- `fg-core.js`: section 19, `DASH_METRICS` (17), `DASH_PRESETS` (6 boards), `widgetData`, `dashCSV`, `dashText`.
- `staff.html`: Dashboards tab (boards, gallery, grid, charts, CSV, digest, definitions, brand, A4 print layout), written reports kept in a drawer.
- `appeal.html`: picks up brand name, tagline, colour and logo.
- Tests: `sim/dashboards_test.mjs` (core), `sim/dashboards_ui_test.mjs` (UI, roles, brand, A4 PDF page-split check; needs Playwright and `pdftotext`), `sim/stage10_ui_test.mjs` updated for the new tab layout.
- Docs: `docs/dashboards.md`, `docs/role-matrix.md`, README.
