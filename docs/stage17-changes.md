# Stage 17: light and dark themes, one switch

- **Light is the default.** A device set to dark no longer forces dark mode; the person must choose Dark (or "Match my device").
- **One switch on every page** (staff header, index, team, crm, rescuer, appeal): Light / Dark / Match my device.
- **One shared key**, `fg_theme` in localStorage (values `light`, `dark`, `auto`). The choice carries across all pages on the site. No cookies.
- **No flash.** `theme.js` is the first, synchronous script in `<head>` and sets `data-theme` before first paint.
- Staff dark mode is navy and pink (the old teal dark is gone); public pages get the same navy through `theme-dark.css`. The Profile menu no longer has a separate Appearance row.
- Hard-coded light backgrounds on the public pages now use theme variables.
- Checks: axe-core WCAG A/AA 0 violations on every staff tab and the five public pages, light and dark. UI tests: `sim/theme_ui_test.mjs` (default light on a dark device, switch on every page, shared key, system follow, phone width), plus all earlier UI suites.

Files: theme.js, theme-dark.css (new); staff.html, index.html, team.html, crm.html, rescuer.html, appeal.html; sim/theme_ui_test.mjs (new), sim/stage15_ui_test.mjs.
