# Dashboards (stage 13)

The old Reports tab is now **Dashboards**: saved boards of widgets built from predefined metrics, in the style of CRM dashboards. The written reports (board summary, executive one-pager, finance detail) are still there in the "Written reports" drawer.

## Boards
Six boards ship: Executive, Board, Fundraising, Operations, Autopilot health, Malaysia seasons. They belong to the organization. A person with `edit` can **Duplicate** one into their own copy, **New dashboard**, Rename or Delete their own boards. An admin can edit organization boards and **Lock for everyone**, which makes them read only for others.

## Widgets
Open **Customize**, then **Add widget** for the gallery. 17 metrics: amount raised, gifts, average gift, donors, new donors, retention, monthly sponsors, lapsed donors, appeal progress, campaign ranking, ask vs gift, task backlog, autonomy rate, audit pass rate, unsubscribe rate, forecast, Malaysia seasons.
Each widget has a type (number, line, bar, donut, table or goal, as the metric allows), a time range (30 or 90 days, 12 months), a gift-type and campaign filter, a comparison with the previous period, and a green/yellow/red rule. Status is always a symbol plus a word, never colour alone.
Size: S, M, L, XL on a 12-column grid. Move with the arrow buttons or drag. Settings and Remove sit on each card. Layouts are saved per person (own boards) or per organization (org boards) in the browser.

## Metric definitions (admin)
Green and red lines and a plain-language definition per metric are set once and apply to every widget and digest, like the Today tiles.

## Sharing
- **Print or save as PDF:** designed for A4 (the Malaysia default). Cover header with logo, organization name, board name, tagline and generated date; each widget is a card that is not split across pages; footer with page number and "Synthetic demo data" while in demo. Status uses symbols and words so a black-and-white print still reads.
- **CSV per widget** (needs `export`).
- **Digest:** type up to 10 internal recipients (board, leaders, never donors); send now or schedule. Simulated: recorded in the review queue and audit log, nothing is delivered. Only widgets the sender's role may see go in.

## Charts
Drawn as inline SVG with no library and no network. Every chart has a text label and a "Show the numbers as a table" alternative.

## Organization brand (admin)
Name, tagline, primary and accent colours, logo (under 150 KB). Applied to printed boards, digests and appeal pages (colour, name and tagline travel in the link; the logo is read from the same browser). Automatic donor emails are plain text and carry only the name and tagline in the sign-off. Defaults are this app's own paw palette. **Do not use PetFinder.my's logo or marks as if this were their product.**

## Honest limits
Forecast is a naive three-period mean, labelled as such. Boards and layouts live in the browser (a live deployment would store them on the server). Scheduled digests run while the page is open. All data in the demo is synthetic.
