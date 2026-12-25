# Stage 16: colours from the competition page

Greg: the colours did not match the Fur Good competition branding. The palette now comes from the PetFinder.my AI Fur Good page on Kaggle (cover art and page): peach cream background, deep navy, magenta pink, house teal-blue, grass green, warm orange.

No logo or mark is copied; only colours. Layout is unchanged.

| Token | Value | Use |
|---|---|---|
| `--brand` / `--accent` | #b8195f | buttons, active tab, charts |
| `--brand-d` | #8f1049 | pressed/dark brand |
| `--band` / `--ink` | #1f2350 | header band, text |
| `--bg` | #fdf1e7 | page background |
| `--soft` | #fde4ef | selected/soft pink |
| `--coral` | #e8832a | header underline, accents |
| `--sun` | #f2b04a | logo tile |
| `--teal` / `--focus` | #1f6f8b | focus ring, secondary |
| `--grass` | #8fc26a | decoration only |

Status colours (green, amber, red) are unchanged and always come with a symbol and a word. Dark mode is now navy. The org brand setting (Dashboards) still overrides the primary colour.

Files: staff.html, index.html, team.html, crm.html, rescuer.html, appeal.html. Also: muted text darkened to #5b6475 and a missing file-input label added on rescuer.html (axe).
Checks: axe-core WCAG A/AA 0 violations on staff (all tabs, light and dark) and the five public pages; UI tests pass.
