# Stage 15 changes (visual refresh and polish)

Cumulative overlay: includes stage 14, so uploading it alone is enough if stage 14 is not yet live.

## Fixes
- **Currency:** the Donors Ask column, suggested asks, donor briefs, exception reasons, journey and message templates and the Settings/Campaign labels now follow the locale (RM in the Malaysia default). `FG.setCur()` carries the symbol; the public widget stays in USD.
- **Today:** the colour legend shows once. Autonomy rate and Audit pass rate show a muted "Not active" card in Guided mode instead of the word "Guided" as a number.
- **Write note / thank-yous:** "just arrived" is only used for a gift from the last day or two; older gifts get "Thank you for your RM x gift to Pet". One greeting: "Hi Dan," then "Terima kasih." The draft always uses the pet on the donor's own latest gift.
- **Demo data:** three finished appeals spread over the past year, so charts have 12 months of history. Growth above 300% is written as "more than Nx".
- **Print:** no stray page heading above the cover; charts are height-limited so more cards fit a page.

## Look and feel
- Left sidebar, grouped Work / Fundraising / Insights / Admin, with icons, collapsible (remembered), role hiding unchanged. On tablet and phone it becomes a scrolling strip.
- One palette in CSS variables at the top of the style block: deep teal (primary), coral (accent), sunshine, soft sand. Green, yellow and red are used only for status, always with a symbol and a word.
- Header band shows the organization's logo and name; the org brand's primary colour recolours the whole app.
- Donors: coloured initials avatars, distinct segment chips (symbol and word), 12-month giving sparkline with a text label, sticky header, row hover, Comfortable/Compact density (remembered).
- Today: Giving trend and Campaign progress charts (money permission only). Friendlier empty states with a paw illustration.
- Type scale and spacing tokens, card elevation, 44 px touch targets on phones and tablets, strong focus rings, dark mode (Profile menu, Appearance: Match my device / Light / Dark).
- Checked with axe-core (WCAG 2 A and AA) on every tab in light and dark: no violations.

- **Layout fix:** the page shell no longer stretches the header row on short pages (every role); a coordinator's Tasks drawer on Today opens by default.

## Not changed
`index.html`, `team.html` and `crm.html` (public pages) keep their own palette. Appeal pages use the new default palette and the org brand.

## Tests
`sim/stage15_test.mjs` (core), `sim/stage15_ui_test.mjs` (sidebar, brand, Today, Donors, ringgit everywhere, dark mode, 390 and 768 px layouts, touch targets, focus ring). Before/after screenshots are in `previews/stage15-*.png`.
