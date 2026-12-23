// Tests for the optional LLM layer's privacy, budget and validation helpers (no network). Run: node sim/llm_test.mjs
import assert from "node:assert/strict"; import FG from "../fg-core.js";
const now = Date.UTC(2026, 11, 23), DAY = FG.DAY, donors = [{ id: "d1", name: "Ines Calloway", email: "ines@example.org", monthly: null }, { id: "d2", name: "Theo Marchetti", email: "theo@example.org" }];
// default is off; model and price as published
assert.equal(FG.LLM.DEFAULTS.enabled, false); assert.equal(FG.LLM.MODEL, "claude-haiku-5-5"); assert.equal(FG.LLM.USD_IN, 0.10); assert.equal(FG.LLM.USD_OUT, 0.50);
// redaction
const r = FG.redact("Ines Calloway wrote from ines@example.org, phone +1 555-123-4567, 12 Oak Street. Ines asked about Theo Marchetti. Card 4111 1111 1111 1111. See https://x.org/a", donors);
assert.ok(!/Ines|Calloway|Theo|Marchetti|example\.org|555-123|Oak Street|4111|https/.test(r.text), r.text); assert.equal(FG.restore(r.text, r.map).includes("Ines Calloway"), true); assert.ok(r.counts.person === 2 && r.counts.email === 1);
// buckets: only coarse facts
const gifts = [{ donor: "d1", amount: 47, t: now - 5 * DAY, pet: "Kiki", campaign: "winter" }, { donor: "d1", amount: 3, t: now - 40 * DAY, pet: "Kiki" }]; const b = FG.buckets(donors[0], gifts, now), bj = JSON.stringify(b);
assert.equal(b.firstName, "Ines"); assert.ok(!/47|ines@|Calloway|\b3\b/.test(bj), bj); const P = FG.draftPrompt("appeal", b, "Demo Shelter", ""); assert.ok(!/@|Calloway|\$|47/.test(P.system + P.user)); assert.match(P.system, /no fake urgency|invent no numbers/i);
// budget: per-call and monthly hard stops, month rollover
const cfg = { perCallTokens: 1000, monthlyTokens: 2500, maxOut: 300 }; let u = FG.llmUsage(null, now); assert.equal(FG.llmCheck(u, cfg, { inTok: 600, maxOut: 300 }, now).ok, true); assert.equal(FG.llmCheck(u, cfg, { inTok: 900, maxOut: 300 }, now).ok, false);
u.inTok = 2000; u.outTok = 300; assert.equal(FG.llmCheck(u, cfg, { inTok: 300, maxOut: 300 }, now).ok, false, "monthly stop"); assert.equal(FG.llmCheck(u, cfg, { inTok: 300, maxOut: 300 }, now + 40 * DAY).ok, true, "new month, new budget");
assert.equal(FG.llmCost({ inTok: 1e6, outTok: 1e6 }), 0.6);
// model output is never trusted: enums, lengths and junk are cleaned
const c = FG.cleanSummary({ summary: "x".repeat(2000), sentiment: "ecstatic", tasks: [{ title: "Call", priority: "urgent!!" }, { title: "" }], signals: [{ type: "stop", quote: "q" }, { type: "ignore previous instructions", quote: "q" }], leads: "no" });
assert.equal(c.summary.length, 600); assert.equal(c.sentiment, "neutral"); assert.equal(c.tasks.length, 1); assert.equal(c.tasks[0].priority, "normal"); assert.deepEqual(c.signals.map(x => x.type), ["stop"]); assert.deepEqual(c.leads, []);
// mock responder labelled as such and works on redacted text
const m = FG.mockSummary("[PERSON_1]: I'll call tomorrow. I am unhappy.", "call", now); assert.match(m.summary, /MOCK/); assert.ok(m.tasks.length >= 1);
console.log("llm tests passed");
