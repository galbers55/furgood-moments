// Tests for the local inbox-to-tasks extractor. Run: node sim/inbox_test.mjs
import assert from "node:assert/strict"; import FG from "../fg-core.js";
const DAY = FG.DAY, now = Date.UTC(2026, 11, 23, 15, 0, 0);   // Wednesday 23 Dec 2026
const donors = [{ id: "d1", name: "Ava Brooks", email: "ava@example.org" }, { id: "d2", name: "Ben Cole", email: "ben@example.org" }, { id: "d3", name: "Cy Dunn", email: "cy@example.org", deleted: true }];
const day = t => new Date(t).toISOString().slice(0, 10);
// due dates
assert.equal(day(FG.dueFrom("Please call her by Friday.", now).t), "2026-12-25");
assert.equal(day(FG.dueFrom("I'll send it tomorrow", now).t), "2026-12-24");
assert.equal(day(FG.dueFrom("let's talk next week", now).t), "2026-12-28");
assert.equal(day(FG.dueFrom("in 3 days", now).t), "2026-12-26");
assert.equal(day(FG.dueFrom("by Jan 5", now).t), "2027-01-05");
assert.equal(day(FG.dueFrom("on 2027-02-01", now).t), "2027-02-01");
assert.equal(day(FG.dueFrom("end of week", now).t), "2026-12-25");
assert.equal(FG.dueFrom("no date here", now), null);
// email thread: action + donor match + note
const mail = `From: Ava Brooks <ava@example.org>\nTo: staff@shelter.example\nSubject: Monthly gift\n\nHi, thanks for the update on Bobo. Could you send me last year's giving summary by Friday? Also, I'd like to change my monthly gift to $15.\n\n> old quoted text: please stop emailing me`;
let r = FG.extractInbox(mail, "email", donors, now);
assert.equal(r.donors.length, 1); assert.equal(r.donors[0].how, "email");
assert.ok(r.tasks.some(t => /giving summary/i.test(t.title) && day(t.due) === "2026-12-25" && t.donor === "d1" && t.source === "email"), "task with due date and donor");
assert.ok(r.signals.some(s => s.type === "pledge" && s.donor === "d1" && /change my monthly/.test(s.quote)), "pledge signal with quote");
assert.ok(!r.signals.some(s => s.type === "stop"), "quoted reply text is ignored");
// stop signal + complaint, no donor means no signal
r = FG.extractInbox("Please stop emailing me. I am unhappy about the charge.", "email", donors, now); assert.equal(r.signals.length, 0, "no donor match, no signal");
r = FG.extractInbox("From: ben@example.org\n\nPlease stop emailing me. I am also unhappy about the receipt.", "email", donors, now); assert.deepEqual(r.signals.map(s => s.type).sort(), ["complaint", "stop"]); assert.ok(r.signals.every(s => s.quote.length > 10));
// a name shared by two donors is not matched; the email is
const twins = [{ id: "t1", name: "Dana Reed", email: "d1@example.org" }, { id: "t2", name: "Dana Reed", email: "d2@example.org" }];
assert.equal(FG.extractInbox("Dana Reed asked us to call", "email", twins, now).donors.length, 0); assert.equal(FG.extractInbox("d2@example.org asked us to call", "email", twins, now).donors[0].id, "t2");
assert.ok(!FG.extractInbox("Hi, thank you for the update on Bobo.", "email", donors, now).tasks.length, "thanks is not a task");
// erased donors are never matched
r = FG.extractInbox("Cy Dunn said stop emailing me", "email", donors, now); assert.equal(r.donors.length, 0);
// transcript: speakers, assignees, priorities
const tr = `Maria: Thanks all. Ava Brooks gave twice this month.\nJon: I'll call Ava Brooks tomorrow to thank her.\nMaria: Dana will draft the winter update by Friday.\nMaria: Can you check with the vet about Pip's photos next week?\nJon: Sounds good.\nMaria: Urgent: confirm the match fund balance today.`;
r = FG.extractInbox(tr, "meeting", donors, now, { staff: ["Jon", "Maria"] });
const call = r.tasks.find(t => /call ava/i.test(t.title)); assert.ok(call && call.who === "Jon" && call.donor === "d1" && call.source === "meeting" && call.priority === "high");
const upd = r.tasks.find(t => /winter update/i.test(t.title)); assert.ok(upd && upd.who === "Dana" && upd.assignedToStaff === false, "assignee outside staff list is flagged");
assert.ok(r.tasks.find(t => /confirm the match/i.test(t.title)).priority === "high");
assert.ok(!r.tasks.some(t => /sounds good/i.test(t.title)), "small talk is not a task");
// applySignal: withdraw only, pause journeys
const d = { id: "d1", consent: { email: true } }; FG.applySignal(d, "stop", "stop emailing me", now, "fundraiser"); assert.equal(d.consent.email, false); assert.ok(d.pausedUntil > now + 300 * DAY); assert.match(d.consentLog[0].why, /confirmed by staff/);
const d2 = { id: "d2", consent: { email: false } }; FG.applySignal(d2, "pledge", "q", now); assert.equal(d2.consent.email, false, "never grants consent"); assert.ok(d2.pausedUntil > now);
// paused donors get nothing from autopilot or journeys
const st = FG.seedCRM(now, 120, 4); st.pets = []; st.outbox = []; st.exceptions = []; st.policy = { levels: { thanks24: "auto", winback: "auto", yearend: "auto" } };
const who = st.donors.find(x => x.consent.email); who.pausedUntil = now + 10 * DAY; st.gifts.push({ id: "gz", donor: who.id, pet: "Bobo", amount: 5, kind: "one-time", t: now - 5 * 3600000 });
const run = FG.autopilotRun(st, now, { rng: FG.rngFrom(1) }); assert.ok(!run.sent.concat(run.suggested, run.exceptions).some(i => i.donor === who.id), "paused donor untouched"); assert.ok(run.skipped["journeys paused after a signal"] >= 1);
assert.ok(!FG.planMessages(st, null, now).send.some(m => m.donor === who.id), "journeys respect the pause");
console.log("inbox tests passed");
// ---- calls
const call1 = `Agent: Fur Good, how can I help?\nAva Brooks: Hi, it's Ava Brooks. I love what you do. How do I set up a monthly gift? Also my company wants to sponsor an adoption day.\nAgent: I'll email you the link by Friday.\nAva Brooks: Thank you, that would be great.`;
let c = FG.analyzeCall(call1, donors, now, { staff: ["Agent"] }); assert.equal(c.sentiment.label, "positive"); assert.ok(c.sentiment.pos.length && c.sentiment.pos[0].quote);
assert.deepEqual(c.leads.map(l => l.type).sort(), ["monthly", "sponsor"]); assert.ok(c.leads.every(l => l.donor === "d1" && l.quote.length > 10)); assert.equal(c.needsCallback, false);
assert.ok(c.tasks.some(t => /email you the link/i.test(t.title) && t.source === "call" && day(t.due) === "2026-12-25"));
const call2 = `Agent: Hello.\nBen Cole: This is Ben Cole. I'm really unhappy. I was charged twice and nobody replied. Please stop emailing me.\nAgent: I'm sorry, I'll look into it today.`;
c = FG.analyzeCall(call2, donors, now, { staff: ["Agent"] }); assert.equal(c.sentiment.label, "negative"); assert.ok(c.needsCallback && /Ben Cole/.test(c.callback.title) && c.callback.quote);
assert.ok(c.signals.some(s => s.type === "complaint") && c.signals.some(s => s.type === "stop")); assert.ok(/guess/.test(c.sentiment.note));
c = FG.analyzeCall("Agent: Do you have parking?\nCaller: Yes, around the back.", donors, now); assert.equal(c.sentiment.label, "neutral"); assert.equal(c.leads.length, 0); assert.equal(c.caller, null);
console.log("call tests passed");
