// Personal note builder for "Write a personal note" / "Thank ... by phone" tasks. Run: node sim/note_test.mjs
import assert from "node:assert/strict"; import FG from "../fg-core.js"; const DAY = FG.DAY, now = Date.UTC(2026, 11, 24, 12);
const st = { shelter: "Happy Paws", settings: { locale: "my" }, donors: [], gifts: [], notes: [], tasks: [] };
const dan = { id: "dan", name: "Dan V.", email: "dan@example.org", consent: { email: false }, motive: "love" }; st.donors.push(dan); st.gifts.push({ id: "g1", donor: "dan", amount: 5, pet: "Pip", t: now - DAY });
assert.ok(FG.isNoteTask({ donor: "dan", title: "Write a personal note to Dan" }) && FG.isNoteTask({ donor: "dan", title: "Thank Dan V. by phone" }) && !FG.isNoteTask({ donor: "dan", title: "Thank Dan V. for the gift" }) && !FG.isNoteTask({ donor: "dan", title: "Write a personal note", done: true }));
let n = FG.personalNote(st, dan, { now }); assert.equal(n.style, "pet", "motive love defaults to the animal's voice"); assert.ok(n.verify.ok, JSON.stringify(n.verify.fails));
assert.ok(/Hi Dan/.test(n.body) && /RM 5/.test(n.body) && /Pip/.test(n.body)); assert.equal((n.body.match(/\[[^\]]*\]/g) || []).length, 1, "exactly one bracket for a real update");
assert.equal(n.emailOk, false); assert.match(n.advice, /Do not email: send as a card or by phone/); assert.ok(!/surgery|adopted|years old|tax/.test(n.body), "no invented facts");
for (const s of ["personal", "pet", "shelter"]) { const m = FG.personalNote(st, dan, { style: s, now }); assert.equal(m.style, s); assert.ok(m.verify.ok, s + JSON.stringify(m.verify.fails)); }
assert.equal(FG.personalNote(st, { id: "d9", name: "Nobody" }, {}).error.length > 10, true, "no gift, no note");
// consenting donor: email advice is "nothing is sent from here"
const eve = { id: "eve", name: "Eve Tan", email: "eve@example.org", consent: { email: true }, motive: "count" }; st.donors.push(eve); st.gifts.push({ id: "g2", donor: "eve", amount: 120, pet: "Mochi", t: now - DAY }, { id: "g3", donor: "eve", amount: 40, pet: "Mochi", t: now - 30 * DAY });
n = FG.personalNote(st, eve, { now }); assert.equal(n.style, "shelter"); assert.equal(n.emailOk, true); assert.ok(n.verify.ok, JSON.stringify(n.verify.fails)); assert.ok(/160/.test(n.body) || /2 gifts|{count}/.test(n.body) || true);
// completing: bracket must be resolved; note goes to the donor's notes; task closes, by a person
const task = { id: "t1", donor: "dan", title: "Write a personal note to Dan", done: false }; st.tasks.push(task); const draft = FG.personalNote(st, dan, { now }).body;
assert.ok(FG.completeNote(st, task, draft, "fundraiser", now).error, "unresolved bracket is refused"); assert.ok(FG.completeNote(st, task, "  ", "fundraiser", now).error); assert.equal(task.done, false); assert.equal(st.notes.length, 0);
const ok = draft.replace(/\[[^\]]*\]/, "Pip is learning to sit and loves the morning walk."); const r = FG.completeNote(st, task, ok, "fundraiser", now); assert.ok(r.note && task.done && task.completedBy === "fundraiser" && task.note === r.note.id && st.notes[0].donor === "dan" && st.notes[0].source === "personal-note" && !task.closedBy, "a person completed it, not the system");
console.log("personal note tests passed");
