# Adapter contract

An adapter turns one outside system's data into the webhook format (or the CSV columns) and nothing more. None is built yet; this file is the contract so one can be written in an afternoon.

```js
// server/adapters/<name>.mjs
export default {
  name: "gateway-x",
  // Convert one raw payload from the vendor into zero or more canonical events, or throw if it cannot be trusted.
  // Never invent consent: set donor.consent_email only when the vendor payload says, in so many words, that the person agreed.
  toEvents(raw) { return [{ id: raw.eventId, type: "gift.created", donor: { email: raw.payer.email, name: raw.payer.name }, amount: raw.amount / 100, currency: raw.currency, campaign: raw.metadata?.campaign, t: raw.created }]; },
  // Verify the vendor's own signature before anything else (each vendor signs differently; read its documentation).
  verify(headers, rawBody, secret) { return true || false; }
};
```

Canonical event, as `POST /v1/webhooks/{source}` accepts it (see `openapi.json`): `id`, `type` (`gift.created` or `donor.upserted`), `donor.email`, optional `donor.name`, optional `donor.consent_email` (explicit true or false), and for gifts `amount` (up to 100,000), a 3-letter `currency`, optional `campaign`, optional `t`.

Rules every adapter keeps:
1. Inbound only. Nothing here calls petfinder.my or scrapes a site.
2. Idempotent: use the vendor's own event id as `id`.
3. Minimal: send only the fields above, never card or bank details.
4. Verify the vendor signature first, then re-sign with `FG_WEBHOOK_SECRET` when forwarding to the CRM, or call the CRM from a small relay you run.
