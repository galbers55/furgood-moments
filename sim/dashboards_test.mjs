// Core tests for dashboard metrics (stage 13). Run: node sim/dashboards_test.mjs
import FG from "../fg-core.js"; import assert from "node:assert/strict";
const now = Date.UTC(2026, 11, 24, 12), DAY = FG.DAY, st = FG.seedCRM(now, 300, 9);
st.campaigns = [{ id: "c1", name: "Winter vet fund", type: "appeal", goal: 2000, start: now - 10 * DAY, end: now + 20 * DAY }, { id: "c2", name: "Giving Tuesday", type: "appeal", goal: 500, start: now - 40 * DAY, end: now - 10 * DAY }];
st.gifts.slice(0, 40).forEach((g, i) => g.campaign = i % 2 ? "c1" : "c2"); st.tasks = [{ id: "t", title: "x", due: now - DAY, done: false, assignee: "admin" }];
const ctx = (o = {}) => Object.assign({ now, gifts: st.gifts, donors: st.donors, tasks: st.tasks, campaigns: st.campaigns, state: st, health: { sent30: 60, unsubRate: 0.004 }, asks: [10, 12, 15], calendar: [{ id: "cny", name: "CNY", date: "2027-02-06", lead: 21 }], fmt: n => "RM " + Math.round(n), today0: now - 12 * 3600000 }, o);
const W = (metric, o = {}) => FG.widgetData(ctx(o.ctx), Object.assign({ metric, type: "number", range: 30 }, o.w || {}));
// 1 every metric x every allowed type returns text, rows or series, and a valid status
for (const [id, m] of Object.entries(FG.DASH_METRICS)) { assert.ok(m.label && m.perm && Array.isArray(m.types) && m.types.length, id); for (const t of m.types) { const d = W(id, { w: { type: t, goal: 100 } }); assert.ok(!d.error, id + " " + t); assert.ok(d.text != null && d.text !== "NaN" && !/undefined|NaN/.test(d.text), id + " text"); assert.ok(["good", "warn", "bad", "none"].includes(d.status), id + " status"); } }
assert.equal(Object.keys(FG.DASH_METRICS).length, 17); assert.equal(Object.keys(FG.DASH_PRESETS).length >= 6, true);
// 2 numbers match the data
const since = d => st.gifts.filter(g => g.t >= now - d * DAY && g.t <= now); const sum = a => a.reduce((s, g) => s + g.amount, 0);
const raised = W("raised"); assert.equal(Math.round(raised.value), Math.round(sum(since(30)))); assert.equal(W("gifts").value, since(30).length); assert.equal(Math.round(W("avgGift").value * 100), Math.round(sum(since(30)) / since(30).length * 100));
// 3 comparison with the prior period
const prev = st.gifts.filter(g => g.t >= now - 60 * DAY && g.t < now - 30 * DAY); assert.equal(Math.round(raised.prev), Math.round(sum(prev))); assert.ok(raised.prevText);
// 4 filters narrow the numbers
const one = W("gifts", { w: { seg: "onetime" } }).value, mon = W("gifts", { w: { seg: "monthly" } }).value; assert.ok(one + mon <= W("gifts").value && one < W("gifts").value);
const cg = st.gifts.filter(g => g.campaign === "c1" && g.t >= now - 90 * DAY); assert.equal(W("gifts", { w: { campaign: "c1", range: 90 } }).value, cg.length);
// 5 ranges change the series buckets: 30 daily, 90 weekly, 365 twelve monthly
assert.ok(W("raised", { w: { type: "line", range: 30 } }).series.length >= 28); assert.ok(W("raised", { w: { type: "line", range: 90 } }).series.length <= 14); assert.equal(W("raised", { w: { type: "line", range: 365 } }).series.length, 12);
// 6 colour rules: org definitions override the defaults, and the status is never colour only (FG.STATUS carries icon and label)
const tk = W("tasks"); assert.equal(tk.status, "warn"); const relaxed = W("tasks", { ctx: { defs: { tasks: { good: 5, bad: 9 } } } }); assert.equal(relaxed.status, "good"); for (const k of ["good", "warn", "bad"]) assert.ok(FG.STATUS[k].icon && FG.STATUS[k].label);
// 7 forecast is flagged as a forecast, and an empty book gives zeros not NaN
assert.ok(W("forecast", { w: { type: "line" } }).series.some(p => p.forecast)); const empty = W("raised", { ctx: { gifts: [], donors: [] } }); assert.equal(empty.value, 0); assert.ok(!/NaN/.test(empty.text)); assert.ok(!/NaN|Infinity/.test(W("retention", { ctx: { gifts: [], donors: [] } }).text));
// 8 CSV and text alternative: header, escaping, one row per item
const csv = FG.dashCSV(W("campaigns", { w: { type: "table", range: 365 } })); assert.match(csv, /^Metric,/); assert.ok(csv.split("\n").length >= 3); assert.match(FG.dashText("Board", [W("raised")]), /Amount raised/);
// 9 permissions: each metric has the perm that its data needs, and roles follow it
assert.ok(Object.values(FG.DASH_METRICS).filter(m => m.perm === "money").length >= 10); const can = (r, p) => FG.can(r, p);
const vis = r => Object.entries(FG.DASH_METRICS).filter(([, m]) => can(r, m.perm)).map(([k]) => k); assert.equal(vis("admin").length, 17); assert.ok(!vis("coordinator").includes("raised") && vis("coordinator").includes("tasks")); assert.ok(vis("viewer").includes("raised") && !vis("viewer").includes("autonomy")); assert.ok(vis("fundraiser").includes("raised") && vis("fundraiser").includes("audit") && !vis("coordinator").includes("audit"));
// 10 presets only name real metrics and types
for (const [k, p] of Object.entries(FG.DASH_PRESETS)) for (const w of p.widgets) { assert.ok(FG.DASH_METRICS[w.metric], k + " " + w.metric); assert.ok(FG.DASH_METRICS[w.metric].types.includes(w.type), k + " " + w.metric + " " + w.type); assert.ok(FG.DASH_SIZES.includes(w.size)); }
console.log("dashboard core tests passed");
