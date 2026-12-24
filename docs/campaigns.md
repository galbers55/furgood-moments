# How campaigns work

A campaign is a label, a goal, a date range, an audience and a message. Three things hang off it.

1. **A public appeal page** (`appeal.html`). Every campaign can produce one. It shows the story, a goal thermometer, a gift form (simulated) and share buttons (WhatsApp, email, copy link). There are three templates, set per campaign on its detail page:
   - *Standard appeal*
   - *Giving day* (Giving Tuesday style: header band, hours-left countdown in the last 48 hours, optional match note)
   - *Monthly sponsors* (monthly gift is the default and the amounts are small)
   The staff CRM builds the link. The figures on the page are a snapshot carried in the link (campaign name, story, goal, raised so far, end date, shelter name). The snapshot never contains donor names, emails, audience segment or per-gift data (`FG.publicCampaign`, tested in `sim/stage10_test.mjs`). A live deployment would serve the same fields from the server instead of the link.
2. **Gifts.** A gift on the page is queued in the browser. The staff CRM, on the same origin, imports it the next time it opens: it is added to the campaign, an anonymous gift stays anonymous, a donor record is created only if the giver typed an email, and the updates (marketing) consent is recorded only if they ticked it. Receipt consent is separate and is never marketing consent. Gifts of $100 or more create a task for a person to thank the donor personally.
3. **Outreach.** The campaign's own email (edited and approved on its detail page, one a week, consent required) goes to the audience. The page link goes in that email.

## What happens after a gift (the flow shown on every campaign page)

| Step | What happens | Who decides |
|---|---|---|
| Gift arrives | page, widget or staff entry; counted in the campaign | the donor |
| Receipt | only if they ticked the receipt box | the donor |
| Thank-you within 24 hours | Autopilot rule `thanks24`, in the voice chosen in Settings; gifts of $100+ (or $250 in total) go to a person first | Autopilot level, or a person |
| 7-day update, 21-day monthly invitation | Autopilot journeys, inside the guardrails | Autopilot level |
| Task for a person | personal thank-you for larger gifts; call-backs | a person |

*Monthly sponsors* and *Widget gifts* are always-on campaigns: they never end, so they have no goal. The monthly page is `appeal.html?c=monthly` and the widget gifts come in through `index.html` / `embed.js`. They appear in the same totals and feed the same flow.

## Limits of the demo
No payment is taken. The page and the CRM share data only because they are on the same origin in the same browser. A real deployment needs the server (`server/`) to store the campaign, serve the public fields and receive gifts from a payment provider's webhook.
