// Evidence-based auto-close of tasks. Run: node sim/taskclose_test.mjs
import assert from "node:assert/strict"; import FG from "../fg-core.js"; const DAY = FG.DAY, now = Date.UTC(2026, 11, 24, 12);
const mk = (o) => Object.assign({ id: "t" + Math.random(), donor: "d1", due: now + DAY, done: false, created: now - 2 * DAY, assignee: "fundraiser" }, o);
const st = { tasks: [], outbox: [], gifts: [], calls: [], ledger: [] };
const thank = mk({ title: "Thank Sam personally for the gift" }), thankNoEv = mk({ title: "Thank Lee for the gift", donor: "d2" }), win = mk({ title: "Win-back call: Priya has lapsed", donor: "d3" }), win2 = mk({ title: "Win-back call: Omar has lapsed", donor: "d4" }), win3 = mk({ title: "Win-back call: Zed has lapsed", donor: "d5" }), team = mk({ title: "Team follow-up: invite Ana's team", donor: "d6" }), other = mk({ title: "Fix the broken link on the page", donor: "d1" }), old = mk({ title: "Thank Raj", donor: "d7" });
st.tasks.push(thank, thankNoEv, win, win2, win3, team, other, old);
st.outbox.push({ donor: "d1", status: "sent", step: "thanks24", t: now - DAY }, { donor: "d2", status: "sent", step: "thanks24", t: now - 9 * DAY }, { donor: "d6", status: "sent", step: "teamnudge", t: now - 3600000 }, { donor: "d7", status: "queued", step: "thanks24", t: now - 3600000 }, { donor: "d1", status: "sent", step: "upgrade", t: now - 3600000 });
st.gifts.push({ id: "g1", donor: "d3", amount: 15, t: now - 3600000 }); st.calls.push({ donor: "d4", t: now - 7200000, sentiment: "neutral" });
const closed = FG.autoCloseTasks(st, now); const ids = closed.map(c => c.id);
assert.ok(thank.done && thank.closedBy.by === "system" && /thank-you was sent/.test(thank.closedBy.why)); assert.ok(win.done && /gave again/.test(win.closedBy.why)); assert.ok(win2.done && /call was logged/.test(win2.closedBy.why)); assert.ok(team.done && /message went out/.test(team.closedBy.why));
assert.ok(!thankNoEv.done, "a thank-you sent BEFORE the task existed is not evidence"); assert.ok(!win3.done, "no gift or call, stays open"); assert.ok(!other.done, "unrelated task stays open"); assert.ok(!old.done, "a queued (unapproved) message is not evidence"); assert.equal(closed.length, 4);
assert.equal(st.ledger.filter(l => l.kind === "auto" && l.code === "task_close").length, 4, "counted as no-human-touch"); assert.equal(FG.autonomyStats(st, now).auto, 4);
assert.deepEqual(FG.autoCloseTasks(st, now), [], "idempotent");
// a person reopens it: it is not closed again, and the evidence trail is removed
FG.reopenTask(thank); assert.equal(thank.done, false); assert.ok(!thank.closedBy); assert.deepEqual(FG.autoCloseTasks(st, now), []); assert.equal(thank.done, false, "stays open after a human reopen");
// a task closed by a person is never touched, and a task with no donor is left alone
const hum = mk({ title: "Thank Sam", done: true }), nod = mk({ title: "Thank everyone", donor: null }); st.tasks.push(hum, nod); FG.autoCloseTasks(st, now); assert.ok(!hum.closedBy && !nod.done);
console.log("task auto-close tests passed");
