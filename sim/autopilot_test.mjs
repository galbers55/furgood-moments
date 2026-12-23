// Guardrail tests for the autopilot engine. Run: node sim/autopilot_test.mjs
import assert from "node:assert/strict"; import FG from "../fg-core.js";
const DAY = FG.DAY, now = Date.UTC(2026, 11, 23, 15, 0, 0);   // 23 Dec 2026, in the year-end window
function world() { const st = FG.seedCRM(now, 300, 9); st.pets = [{ name: "Bobo", longStay: true }, { name: "Rusty", anniversary: now + 2 * DAY }, { name: "Mochi", matchUntil: now + 9 * DAY }]; st.outbox = []; st.exceptions = []; st.policy = { levels: {} };
  const d = st.donors[0]; d.consent = { email: true }; st.gifts.push({ id: "gx", donor: d.id, pet: "Mochi", amount: 10, kind: "one-time", t: now - 5 * 3600000 }); return st; }
const run = (st, extra) => { st.policy = Object.assign({ levels: {} }, extra || {}); return FG.autopilotRun(st, now, { rng: FG.rngFrom(1) }); };
let st = world();
// 1 default is suggest: nothing is sent on its own except transactional receipts
let r = run(st); assert.equal(r.sent.filter(i => !i.transactional).length, 0, "default must not auto-send marketing"); assert.ok(r.suggested.length > 0);
// 2 auto with guardrails
r = run(st, { levels: { thanks24: "auto" } }); const thanks = r.sent.filter(i => i.rule === "thanks24");
thanks.forEach(i => { const d = st.donors.find(x => x.id === i.donor); assert.ok(d.consent.email && !d.unsubscribed, "only consented donors"); assert.ok(!FG.inHoldout(d.id, 10), "never the holdout"); assert.ok(i.hour >= 8 && i.hour < 21, "outside quiet hours"); });
// 3 kill switch turns everything into drafts
r = run(st, { kill: true, levels: { thanks24: "auto", upgrade: "auto" } }); assert.equal(r.sent.filter(i => !i.transactional).length, 0); assert.ok(r.suggested.length > 0);
// 4 daily cap
r = run(st, { levels: { thanks24: "auto", update7: "auto", winback: "auto", longstay: "auto", invite: "auto", upgrade: "auto" }, g: { dailySendCap: 3 } }); assert.ok(r.sent.filter(i => !i.transactional).length <= 3); assert.ok(r.deferred.some(i => i.reason === "daily send cap") || r.sent.length < 3);
// 5 no duplicates after applying a run
const before = r.sent.length; FG.applyRun(st, r, now); const r2 = FG.autopilotRun(st, now, { rng: FG.rngFrom(1) }); assert.ok(!r2.sent.some(i => r.sent.some(j => j.key === i.key)), "same key never sent twice");
// 6 per-donor weekly cap: one marketing message a week
st = world(); st.policy = { levels: { thanks24: "auto", update7: "auto", longstay: "auto", winback: "auto", invite: "auto" } }; const a = FG.autopilotRun(st, now, { rng: FG.rngFrom(2) }); FG.applyRun(st, a, now); const per = {}; st.outbox.filter(m => !m.transactional).forEach(m => per[m.donor] = (per[m.donor] || 0) + 1); assert.ok(Object.values(per).every(n => n <= 1), "weekly cap per donor");
// 7 major donor becomes an exception
st = world(); const big = st.donors[1]; big.consent = { email: true }; st.gifts.push({ id: "gb", donor: big.id, pet: "Bobo", amount: 400, kind: "one-time", t: now - 4 * 3600000 }); r = run(st, { levels: { thanks24: "auto" } });
assert.ok(r.exceptions.some(e => e.donor === big.id && /High-value/.test(e.reason)) || FG.inHoldout(big.id, 10), "major donors need a person"); assert.ok(!r.sent.some(i => i.donor === big.id && i.rule === "thanks24"));
// 8 transactional receipts are allowed to a receipt-only address, marketing is not
st = world(); const rc = st.donors[2]; rc.consent = { email: false }; st.gifts.push({ id: "gr", donor: rc.id, pet: "Bobo", amount: 20, kind: "one-time", t: now - 60 * DAY }); r = run(st, { levels: { yearend: "auto", thanks24: "auto", upgrade: "auto" } });
assert.ok(r.sent.some(i => i.donor === rc.id && i.rule === "yearend"), "receipt allowed"); assert.ok(!r.sent.some(i => i.donor === rc.id && !i.transactional), "no marketing without consent"); const m = FG.msgFor(st, "yearend", r.sent.find(i => i.donor === rc.id).vars); assert.ok(!/tax[- ]deductible[^.]*\b(is|are) deductible/i.test(m.body) && /depends on where you live/.test(m.body), "no tax claims");
// 9 holdout share is about 10%
const ids = st.donors.map(d => d.id), share = ids.filter(i => FG.inHoldout(i, 10)).length / ids.length; assert.ok(share > 0.05 && share < 0.16, "holdout ~10%: " + share);
// 10 auto-pause when unsubscribes spike
st = world(); for (let i = 0; i < 80; i++) st.outbox.push({ donor: "d" + (i + 1), status: "sent", auto: true, t: now - 3 * DAY, step: "winback", key: "k" + i }); st.donors.slice(0, 5).forEach(d => d.unsubscribedAt = now - 2 * DAY); r = run(st, { levels: { thanks24: "auto" } });
assert.ok(r.paused && /Unsubscribe rate/.test(r.health.reasons.join(" "))); assert.equal(r.sent.filter(i => !i.transactional).length, 0);
// 11 excluded tags
st = world(); st.donors[0].tags = ["do-not-solicit"]; r = run(st, { levels: { thanks24: "auto" } }); assert.ok(!r.sent.some(i => i.donor === st.donors[0].id));
// 12 prospects: no legal basis means blocked; drafts carry an opt-out and a source line
let p = FG.prospectScore({ org: "Paws Vet", category: "veterinary", source: "referral", contact: "Sam", local: true, basis: "" }); assert.ok(p.blocked); p = FG.prospectScore({ org: "Paws Vet", category: "veterinary", source: "referral", contact: "Sam", local: true, basis: "b2b-contact" }); assert.ok(!p.blocked && p.score >= 80);
const dr = FG.prospectDraft({ org: "Paws Vet", contact: "Sam", basisNote: "a staff member met you at the spring fair" }, "Demo Shelter"); assert.ok(/STOP/.test(dr.body) && /because/.test(dr.body));
// 13 warm prospects only include scored supporters
const w0 = world(), rows = w0.donors.map(d => FG.donorStats(d, w0.gifts, now)).filter(s => s.n && !s.monthly).map(s => ({ x: s.x, tx: s.tx, T: s.T })), wp = FG.warmProspects(w0, FG.bgnbdFit(rows), now); assert.ok(wp.length > 0 && wp.every(x => x.score >= 30));
console.log("autopilot tests passed (" + 13 + " groups)");
