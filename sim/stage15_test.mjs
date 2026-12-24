// Core tests for stage 15 fixes: currency follows the locale, thank-you wording follows the gift's age, one greeting. Run: node sim/stage15_test.mjs
import FG from "../fg-core.js"; import assert from "node:assert/strict";
const now = Date.now(), st = FG.seedCRM(now, 80, 5); st.settings = { locale: "my" }; FG.setCur("RM");
// 1 no hard-coded dollar sign in staff-facing text when the locale is Malaysia
const acts = FG.nextBestActions(st.donors, st.gifts, null, now); assert.ok(acts.length > 0);
for (const a of acts) assert.ok(!/\$\d/.test(a.why || ""), "action text: " + a.why);
const brief = FG.brief(st.donors.find(x => st.gifts.some(g => g.donor === x.id)), st.gifts, null, now); assert.ok(String(brief).length > 20); assert.ok(!/\$\d/.test(String(brief)), "brief");
assert.ok(Object.keys(FG.JOURNEYS).length >= 3); for (const j of Object.values(FG.JOURNEYS)) for (const step of (j.steps || [])) { const t = FG.render(step.body || "", { ask: 10, pet: "Bobo", first: "Dan" }); assert.ok(!/\$\d/.test(t), "journey body: " + t.slice(0, 60)); }
FG.setCur("$"); assert.match(FG.render("a gift of ${ask}", { ask: 10 }), /\$10/, "US keeps the dollar sign"); FG.setCur("RM"); assert.match(FG.render("a gift of ${ask}", { ask: 10 }), /RM 10/);
// 2 thank-you wording: only "just arrived" for a gift from the last day or two
const d = st.donors.find(x => st.gifts.some(g => g.donor === x.id)), mine = st.gifts.filter(g => g.donor === d.id), last = mine.reduce((a, b) => (a.t > b.t ? a : b));
const oldNote = FG.personalNote(st, d, { now: last.t + 40 * 86400000 }), newNote = FG.personalNote(st, d, { now: last.t + 3600000 });
assert.ok(!/just arrived|has arrived|arrived/.test(oldNote.body), "old gift is not described as just arrived: " + oldNote.body.slice(0, 160)); assert.match(oldNote.body, new RegExp("RM " + last.amount)); assert.ok(/arrived|is in\.|Thank you for your/.test(newNote.body));
// 3 one greeting, not a greeting and a repeat of the name
for (const style of ["personal", "pet", "shelter"]) { const n = FG.personalNote(st, d, { style, now }); const first = (d.name || "").split(" ")[0]; assert.equal((n.body.match(new RegExp(first, "g")) || []).length, 1, style + ": the name appears once in the opening: " + n.body.slice(0, 100)); }
// 4 the draft uses the pet on the donor's own latest gift, every time
for (let i = 0; i < 3; i++) { const n = FG.personalNote(st, d, { style: "pet", now }); if (last.pet) assert.ok(n.body.includes(last.pet) || n.subject.includes(last.pet), "pet matches the record"); }
console.log("stage 15 core tests passed");
