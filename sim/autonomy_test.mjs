// Tests for Autonomy mode (review by exception). Run: node sim/autonomy_test.mjs
import assert from "node:assert/strict"; import FG from "../fg-core.js";
const DAY = FG.DAY, now = Date.UTC(2026, 11, 23, 15, 0, 0);
function world() { const st = FG.seedCRM(now, 300, 9); st.pets = [{ name: "Bobo", longStay: true }, { name: "Rusty", anniversary: now + 2 * DAY }, { name: "Mochi", matchUntil: now + 9 * DAY }]; st.outbox = []; st.exceptions = []; st.policy = { levels: {} }; st.settings = { locale: "us" }; return st; }
const plan = (st, p) => { st.policy = Object.assign({ levels: {} }, p || {}); return FG.autopilotRun(st, now, { rng: FG.rngFrom(1) }); };
const give = (st, i, amount, ago, extra) => { const d = st.donors[i]; d.consent = { email: true }; d.unsubscribed = false; d.tags = []; st.gifts.push(Object.assign({ id: "g-t" + i + "-" + amount, donor: d.id, pet: "Mochi", amount, kind: "one-time", t: now - (ago || 5) * 3600000 }, extra || {})); return d; };
const AUTO = { mode: "autonomous", levels: {} };

// 1 Guided mode keeps stage 7-10 behaviour: nothing marketing goes out without an explicit Auto level
let st = world(); give(st, 0, 20); let r = plan(st, { mode: "guided" }); assert.equal(r.sent.filter(i => !i.transactional).length, 0);
// 2 Autonomous makes routine journeys Auto; an explicit level still wins
st = world(); give(st, 0, 20); r = plan(st, AUTO); assert.ok(r.sent.some(i => i.rule === "thanks24") || FG.inHoldout(st.donors[0].id, 10), "thank-you goes by itself");
r = plan(st, { mode: "autonomous", levels: { thanks24: "suggest" } }); assert.ok(!r.sent.some(i => i.rule === "thanks24"), "explicit Suggest wins over the mode default");
r = plan(st, { mode: "autonomous", autonomy: { journeys: { thanks24: "off" } } }); assert.ok(![].concat(r.sent, r.suggested).some(i => i.rule === "thanks24"), "per-journey autonomy can turn a journey off");
// 3 the kill switch still wins in Autonomous mode
r = plan(st, Object.assign({}, AUTO, { kill: true })); assert.equal(r.sent.filter(i => !i.transactional).length, 0);
// 4 verifier: a clean template draft passes; each failure is caught
st = world(); const d0 = give(st, 0, 20); const P = Object.assign(FG.POLICY(), AUTO); const vars = { name: "Sam Lee", first: "Sam", pet: "Mochi", amount: 20, ask: 15, count: 1, shelter: "Happy Paws" };
const base = { state: st, P, donor: d0, vars, rule: "thanks24", hour: 10, now, template: { subject: "", body: "" } }; d0.email = "sam@example.org";
const ok = { subject: "Thank you, Sam", body: "Hi Sam,\n\nThank you for your $20 gift to Mochi. It goes straight to Mochi's care at Happy Paws.\n\nWith gratitude,\nHappy Paws" };
assert.deepEqual(FG.verifyDraft(ok, base), { ok: true, fails: [] });
const bad = (body, code, ctx) => { const v = FG.verifyDraft({ subject: ok.subject, body }, Object.assign({}, base, ctx || {})); assert.ok(v.fails.some(f => f.code === code), code + " expected, got " + JSON.stringify(v.fails)); return v; };
bad(ok.body.replace("$20", "$200"), "number"); bad(ok.body.replace("Hi Sam", "Hi {first}"), "token"); bad(ok.body + "\n\nMochi had surgery last week and is recovering.", "fact");
bad(ok.body + "\n\nYour gift is tax-deductible.", "claim"); bad(ok.body + "\n\nAct now, last chance!", "pressure"); bad(ok.body.replace("Hi Sam", "Hi Priya"), "name");
bad(ok.body + "\n\nPlease give $90 today.", "number"); bad(ok.body, "ask", { vars: Object.assign({}, vars, { ask: 90 }), transactional: false }); bad(ok.body, "quiet", { hour: 22 });
bad(ok.body, "consent", { donor: Object.assign({}, d0, { unsubscribed: true }) }); bad(ok.body, "consent", { donor: Object.assign({}, d0, { consent: { email: false } }) }); bad(ok.body + " 感谢您", "language");
bad("short", "length"); P.autonomy = { banned: ["bargain"] }; bad(ok.body + " A bargain!", "banned"); P.autonomy = {};
// facts and numbers the shelter wrote itself are allowed, and so are the donor's own numbers
st.update = "Mochi had surgery and is 3 months old now"; assert.ok(FG.verifyDraft({ subject: ok.subject, body: ok.body + "\n\nMochi had surgery and is 3 months old now." }, base).ok, "shelter-written text is allowed");
// 5 always-human reasons
const ctx = d => ({ state: st, P, donor: d, now, draft: ok }); st.update = "";
const item = (d, extra) => Object.assign({ rule: "thanks24", donor: d.id, vars, key: "k-" + d.id }, extra);
assert.equal(FG.alwaysHuman(item(d0, { vars: Object.assign({}, vars, { amount: 800 }) }), ctx(d0)).code, "gift");
const d1 = give(st, 1, 20); st.notes = [{ donor: d1.id, text: "She is furious and wants a refund", t: now - DAY }]; assert.equal(FG.alwaysHuman(item(d1), ctx(d1)).code, "complaint");
const d2 = give(st, 2, 20, 5, { note: "In memory of my mother" }); assert.equal(FG.alwaysHuman(item(d2), ctx(d2)).code, "sensitive");
const d3 = give(st, 3, 20); d3.tags = ["bereavement"]; assert.equal(FG.alwaysHuman(item(d3), ctx(d3)).code, "sensitive");
const d4 = give(st, 4, 20); st.calls = [{ donor: d4.id, t: now - DAY, sentiment: { label: "negative", score: -0.6 } }]; assert.equal(FG.alwaysHuman(item(d4), ctx(d4)).code, "angry");
const d5 = { id: "dz-new", name: "New Person", email: "new@example.org", consent: { email: true }, tags: [] }; st.donors.push(d5); assert.equal(FG.alwaysHuman(item(d5, { rule: "invite" }), ctx(d5)).code, "cold");
assert.equal(FG.alwaysHuman(item(d0, { vars: Object.assign({}, vars, { amount: 20 }) }), ctx(d0)), null, "a routine thank-you is not always-human");
assert.equal(FG.alwaysHuman(item(d0), Object.assign(ctx(d0), { draft: { subject: "x", body: "This is a guaranteed cure." } })).code, "legal");
["Why did you charge me twice, I want a refund", "My husband died last month", "Stop emailing me, this is ridiculous!!!"].forEach((t, i) => assert.equal(FG.replyClass(t), ["complaint", "sensitive", "angry"][i]));
assert.equal(FG.replyClass("Lovely photo of Bobo, thanks for the update"), null);
// 6 pipeline: sends only verified drafts, moves failures and always-human cases to exceptions, records the ledger
st = world(); give(st, 0, 20); give(st, 6, 20); give(st, 7, 30); st.notes = [{ donor: st.donors[7].id, text: "I want to complain, this is unacceptable", t: now - DAY }]; give(st, 8, 900);
r = plan(st, AUTO); const sentBefore = r.sent.length; const out = FG.autonomousProcess(st, r, now, { rewrite: (draft, c) => c.item.donor === st.donors[6].id ? { subject: draft.subject, body: draft.body + "\n\nMochi was rescued from a flood and had surgery." } : null });
assert.ok(r.sent.every(i => i.draft && /\S/.test(i.draft.body)), "every send carries its verified draft");
assert.ok(!r.sent.some(i => i.donor === st.donors[7].id && !i.transactional), "complaint gets no automated marketing"); assert.ok(!r.sent.some(i => i.donor === st.donors[8].id && !i.transactional), "large gift gets no automated marketing or thank-you");
const ex7 = r.exceptions.find(e => e.donor === st.donors[7].id && !e.transactional); if (!FG.inHoldout(st.donors[7].id, 10)) assert.equal(ex7.code, "complaint");
const ex6 = r.exceptions.find(e => e.donor === st.donors[6].id && e.code === "verifier"); if (!FG.inHoldout(st.donors[6].id, 10)) { assert.ok(ex6, "AI draft with an invented fact becomes an exception"); assert.ok(ex6.fails.some(f => f.code === "fact"), JSON.stringify(ex6.fails)); assert.ok(!r.sent.some(i => i.donor === st.donors[6].id && i.rule === "thanks24")); }
assert.ok(out.auto + out.human > 0 && st.ledger.length > 0);
FG.applyRun(st, r, now); const sentMsg = st.outbox.find(m => m.step === "thanks24" && m.auto); if (sentMsg) assert.ok(/Unsubscribe/.test(sentMsg.body) && !/rescued from a flood/.test(sentMsg.body));
// 7 invariants still hold in Autonomous mode: consent, holdout, quiet hours, weekly cap, caps
st = world(); st.donors.slice(0, 60).forEach((d, i) => { d.consent = { email: i % 3 !== 0 }; d.tags = []; if (i % 7 === 0) d.unsubscribed = true; st.gifts.push({ id: "gq" + i, donor: d.id, pet: "Mochi", amount: 10 + i % 15, kind: "one-time", t: now - (i % 20 + 1) * 3600000 }); });
r = plan(st, Object.assign({ g: { dailySendCap: 12 } }, AUTO)); FG.autonomousProcess(st, r, now, {}); r.sent.filter(i => !i.transactional).forEach(i => { const d = st.donors.find(x => x.id === i.donor); assert.ok(d.consent.email && !d.unsubscribed && !FG.inHoldout(d.id, 10) && i.hour >= 8 && i.hour < 21); }); assert.ok(r.sent.filter(i => !i.transactional).length <= 12);
// 8 audit sampling is deterministic, near the set rate, and adjustable
st = world(); const keys = Array.from({ length: 2000 }, (_, i) => "k" + i); const pick = s => keys.filter(k => FG.h01 ? FG.h01("audit:" + k) < s : false);
st = world(); for (let i = 0; i < 120; i++) { const d = st.donors[i]; d.consent = { email: true }; d.tags = []; st.gifts.push({ id: "ga" + i, donor: d.id, pet: "Mochi", amount: 12, kind: "one-time", t: now - 3 * 3600000 }); }
r = plan(st, { mode: "autonomous", g: { dailySendCap: 500 }, autonomy: { sample: 0.25 } }); const o8 = FG.autonomousProcess(st, r, now, {}); assert.ok(o8.auto > 30, "enough sends to sample: " + o8.auto); assert.ok(o8.audited > 0 && o8.audited < r.sent.length * 0.4 && o8.audited > r.sent.length * 0.12, `audited ${o8.audited} of ${r.sent.length}`); assert.equal(st.auditQ.filter(a => a.status === "pending").length, o8.audited);
// 9 audit health, downshift, clear
st = world(); st.policy = { mode: "autonomous", levels: {}, autonomy: { minReviews: 10, floor: 0.9 } }; st.auditQ = Array.from({ length: 20 }, (_, i) => ({ id: "a" + i, status: "pending", t: now, key: "k" + i, subject: "s", body: "b" }));
assert.equal(FG.auditHealth(st, now).status, "none", "not enough reviews yet");
for (let i = 0; i < 10; i++) FG.auditReview(st, "a" + i, i < 9 ? "pass" : "fail", "ann", "", now); let h = FG.auditHealth(st, now); assert.equal(h.n, 10); assert.equal(h.rate, 0.9); assert.equal(h.status, "warn"); assert.ok(!st.policy.autonomy.downshift, "90% is at the floor, not under it");
FG.auditReview(st, "a10", "fail", "ann", "wrong pet", now); h = FG.auditHealth(st, now); assert.ok(h.rate < 0.9 && h.status === "bad"); assert.ok(st.policy.autonomy.downshift, "falling pass rate triggers the downshift");
g1(); function g1() { const s2 = world(); give(s2, 0, 20); s2.policy = JSON.parse(JSON.stringify(st.policy)); const rr = FG.autopilotRun(s2, now, { rng: FG.rngFrom(1) }); assert.equal(rr.sent.filter(i => !i.transactional).length, 0, "downshift holds everything at Suggest"); assert.ok(rr.suggested.length > 0); }
assert.equal(FG.auditReview(st, "a10", "pass", "bob", "", now), null, "a reviewed item cannot be reviewed twice"); assert.equal(FG.auditReview(st, "nope", "pass", "bob", "", now), null); assert.equal(FG.auditReview(st, "a11", "maybe", "bob", "", now), null);
FG.clearDownshift(st, now + 1); assert.equal(st.policy.autonomy.downshift, null); assert.equal(FG.auditHealth(st, now + 2).n, 0, "pass rate restarts after an admin clears it");
// 10 ledger and autonomy rate
st = world(); [["auto", "send", 94], ["human", "complaint", 2], ["human", "verifier", 3], ["human", "gift", 1]].forEach(([k, c, n]) => { for (let i = 0; i < n; i++) FG.ledgerAdd(st, now - DAY, k, c, "x"); }); for (let i = 0; i < 50; i++) FG.ledgerAdd(st, now - 40 * DAY, "human", "other", "old");
const as = FG.autonomyStats(st, now); assert.equal(as.auto, 94); assert.equal(as.human, 6); assert.equal(as.rate, 0.94); assert.deepEqual(as.byReason, { complaint: 2, verifier: 3, gift: 1 }); assert.equal(as.status, "good");
// 11 task triage and calendar drafts
st = world(); st.tasks = [{ id: "t1", title: "Call Sam to thank for the gift", due: now + DAY, done: false }, { id: "t2", title: "Merge duplicate records from the import", due: now + 3 * DAY, assignee: "unassigned", done: false }, { id: "t3", title: "Donor says she is furious about a double charge", due: now + DAY, done: false }, { id: "t4", title: "Old overdue thing", due: now - 2 * DAY, done: true }];
const tr = FG.triageTasks(st, now); assert.deepEqual(tr, { auto: 2, human: 1 }); assert.equal(st.tasks[0].assignee, "fundraiser"); assert.equal(st.tasks[1].assignee, "admin"); assert.equal(st.tasks[1].prio, "high"); assert.ok(st.tasks[2].triaged.needsPerson && !st.tasks[2].assignee, "sensitive task is left for a person"); assert.ok(!st.tasks[3].triaged, "done tasks are left alone");
assert.deepEqual(FG.triageTasks(st, now), { auto: 0, human: 0 }, "triage is idempotent");
st = world(); st.settings = { locale: "my" }; st.campaigns = []; const cd = FG.calendarDrafts(st, Date.UTC(2027, 0, 25)); assert.ok(cd.length >= 1 && st.campaigns.every(c => c.draft && c.auto)); assert.deepEqual(FG.calendarDrafts(st, Date.UTC(2027, 0, 25)), [], "no duplicate drafts"); assert.ok(st.campaigns.every(c => c.end > Date.UTC(2027, 0, 25)), "past festivals are skipped");
// 12 guided mode is untouched by the pipeline
st = world(); give(st, 0, 20); r = plan(st, { mode: "guided", levels: { thanks24: "auto" } }); const n0 = r.sent.length; const og = FG.autonomousProcess(st, r, now, {}); assert.equal(r.sent.length, n0); assert.ok(!r.sent.some(i => i.draft)); assert.equal(og.auto, 0);
console.log("autonomy tests passed");
