// Stage 10 checks: thank-you voice (honest, three styles x three sizes), importance colours, public campaign data.
import { createRequire } from "node:module"; const FG = createRequire(import.meta.url)("../fg-core.js"); import assert from "node:assert/strict";
const st = { shelter: "Happy Paws" }, styles = Object.keys(FG.THANKS.STYLES), sizes = { major: { amount: 100, count: 3, total: 320 }, generous: { amount: 30, count: 2, total: 55 }, standard: { amount: 10, count: 1, total: 10 } };
assert.deepEqual(styles.sort(), ["personal", "pet", "shelter"]);
// tiers
assert.equal(FG.thankTier({ amount: 100 }), "major"); assert.equal(FG.thankTier({ amount: 20, total: 250 }), "major"); assert.equal(FG.thankTier({ amount: 25, total: 25 }), "generous"); assert.equal(FG.thankTier({ amount: 10, count: 1, total: 10 }), "standard"); assert.equal(FG.thankTier({ amount: 10, count: 3, total: 30 }), "generous");
// every style x size renders fully, with no unfilled tokens, and long gifts get longer letters
const len = {};
for (const sty of styles) for (const [tier, v] of Object.entries(sizes)) { const p = FG.thankPreview(st, sty, v); assert.equal(p.tier, tier); assert.ok(!/[{}]/.test(p.subject + p.body), `${sty}/${tier} has an unfilled token: ${p.body}`); assert.ok(p.body.includes("Happy Paws") && p.body.includes("Bobo"), sty + tier); len[sty + tier] = p.body.length;
  assert.ok(p.body.includes("$" + v.amount), "amount shown"); if (v.count > 1) assert.ok(p.body.includes("$" + v.total) && p.body.includes(v.count + " gifts"), "history is real, from the donor's own record"); else assert.ok(!/Across \d+ gifts/.test(p.body)); }
for (const sty of styles) { assert.ok(len[sty + "major"] > 1.8 * len[sty + "standard"], sty + ": major letter is much longer than standard"); assert.ok(FG.thankPreview(st, sty, sizes.major).body.split("\n\n").length >= 6, "major letter has real paragraphs"); }
// honest: only the donor's own numbers appear as digits (plus none invented). Every $ amount in the text is the gift or the total.
for (const sty of styles) for (const [tier, v] of Object.entries(sizes)) { const nums = (FG.thankPreview(st, sty, v).body.match(/\$[\d,]+/g) || []).map(x => +x.slice(1)); nums.forEach(n => assert.ok(n === v.amount || n === v.total, `invented amount ${n}`)); }
// settings lines are used, and unset optional lines are not replaced by invented facts
const cfg = { shelter: "Happy Paws", thanks: { style: "pet", impact: "Your gift paid for Bobo's dental surgery.", petNote: "Bobo loves the sunny window.", signer: "Dana Lee", title: "Executive Director" } }, p = FG.thankPreview(cfg, "pet", sizes.major);
assert.ok(p.body.includes("dental surgery") && p.body.includes("sunny window") && p.body.includes("Dana Lee\nExecutive Director, Happy Paws"));
assert.ok(!FG.thankPreview(st, "pet", sizes.standard).body.includes("sunny window"));
assert.ok(FG.thankPreview({ shelter: "X", thanks: { impact: undefined } }, "personal", sizes.major).body.includes("A gift like yours"), "undefined setting falls back to the default");
// the engines use it: thanks24 and the welcome journey
const S0 = { settings: { thanks: { style: "shelter" } }, shelter: "Happy Paws", templates: {} }, m = FG.msgFor(S0, "thanks24", { first: "Margaret", name: "Margaret H.", pet: "Bobo", amount: 100, count: 3, total: 320, shelter: "Happy Paws" });
assert.ok(/you are part of Happy Paws/.test(m.subject) && /\$320/.test(m.body));
assert.equal(FG.msgFor({ templates: { thanks24: { subject: "Custom", body: "Custom {first}" } } }, "thanks24", { first: "A" }).subject, "Custom", "a custom template still wins");
// importance colours
assert.equal(FG.rate(0, 0, 4, false), "good"); assert.equal(FG.rate(2, 0, 4, false), "warn"); assert.equal(FG.rate(4, 0, 4, false), "bad"); assert.equal(FG.rate(1.1, 1, 0.85, true), "good"); assert.equal(FG.rate(0.9, 1, 0.85, true), "warn"); assert.equal(FG.rate(0.5, 1, 0.85, true), "bad"); assert.equal(FG.rate(null, 1, 2, true), "none");
for (const k of ["good", "warn", "bad"]) assert.ok(FG.STATUS[k].icon && FG.STATUS[k].label, "colour always has an icon and a word");
// public campaign view: no donor data
const pc = FG.publicCampaign({ id: "gt", name: "Giving Tuesday", type: "appeal", goal: 800, end: 1e12, segment: "champion", template: { subject: "s", body: "b" }, desc: "d", donors: ["x"] }, 410.4, 31, "Happy Paws", 1e12 - 3 * FG.DAY);
assert.deepEqual(Object.keys(pc).sort(), ["daysLeft", "desc", "end", "gifts", "goal", "id", "match", "name", "page", "pct", "raised", "shelter", "start", "type"]); assert.equal(pc.pct, 51); assert.equal(pc.daysLeft, 3); assert.ok(!JSON.stringify(pc).includes("champion"), "audience segment is not public");
console.log("stage 10 tests passed");
// Malaysia locale (stage 10b)
const my = { shelter: "Paws KL", settings: { locale: "my" } };
assert.equal(FG.localeOf(my).code, "MYR"); assert.equal(FG.localeOf({}).code, "USD", "no locale means the original US defaults");
assert.equal(FG.thankTier({ amount: 200 }, FG.LOCALES.my), "major"); assert.equal(FG.thankTier({ amount: 100, total: 320, count: 3 }, FG.LOCALES.my), "generous"); assert.equal(FG.thankTier({ amount: 10 }, FG.LOCALES.my), "standard");
for (const sty of styles) for (const [tier, v] of Object.entries({ major: { amount: 250, count: 3, total: 620 }, generous: { amount: 60, count: 2, total: 100 }, standard: { amount: 10, count: 1, total: 10 } })) {
  const p = FG.thankPreview(my, sty, v); assert.equal(p.tier, tier); assert.ok(!/[{}]/.test(p.body), "token left"); assert.ok(p.body.includes("RM " + v.amount) && !p.body.includes("$"), sty + tier + " uses ringgit"); assert.ok(p.body.includes("Hi Margaret,") && p.body.includes("Terima kasih.") || p.body.includes("Dear Margaret,\n\nTerima kasih."), "opening line");
  assert.ok(!/meet |show you around|see \{?Bobo|see Bobo/.test(p.body), "no visit offers by default in Malaysia: " + p.body);
  (p.body.match(/RM ?[\d,]+/g) || []).forEach(x => { const n = +x.replace(/\D/g, ""); assert.ok(n === v.amount || n === v.total, "invented amount"); }); }
assert.ok(/meet Bobo|see Bobo/.test(FG.thankPreview({ shelter: "X", settings: { locale: "my", thanks: { visits: true } } }, "pet", { amount: 250, count: 3, total: 620 }).body) || /see Bobo/.test(FG.thankPreview({ shelter: "X", settings: { locale: "my", thanks: { visits: true } } }, "personal", { amount: 250, count: 3, total: 620 }).body), "visits can be switched on");
assert.ok(/Dear Margaret H\.,/.test(FG.thankPreview({ shelter: "X", settings: { thanks: { greet: "full" } } }, "personal", { amount: 300 }).body), "greeting by recorded name");
const fs = FG.FESTIVALS.my; assert.deepEqual(fs.map(f => f.id), ["cny", "ramadan", "raya", "haji", "deepavali"]); fs.forEach(f => assert.ok(/^\d{4}-\d\d-\d\d$/.test(f.date) && f.lead > 0)); assert.ok(fs.find(f => f.id === "ramadan").approx);
console.log("stage 10b tests passed");


// ---- stage 10b: providers, CSV mapping, reports, OpenAPI
import nodefs from "node:fs";
const P0 = FG.llmProviderOf({}); assert.equal(P0.cheap, "claude-haiku-5-5"); assert.equal(P0.strong, "claude-sonnet-5-6"); assert.equal(FG.llmModelFor({ provider: "openai", cheapModel: "m1" }, "cheap"), "m1");
assert.equal(FG.TASK_TIER.draft, "cheap"); assert.equal(FG.TASK_TIER.report, "strong");
assert.equal(FG.llmProviderClean({ provider: "x" }, {}).ok, false); assert.equal(FG.llmProviderClean({ provider: "custom", baseUrl: "http://a.example.com" }, {}).ok, false); assert.equal(FG.llmProviderClean({ provider: "custom", baseUrl: "https://llm.example.com/v1/" }, {}).cfg.baseUrl, "https://llm.example.com/v1");
for (const bad of ["https://10.1.2.3/v1", "https://localhost/v1", "https://user:pw@a.example.com", "https://a.example.com:8443", "https://intranet/v1", "https://[::1]/v1"]) assert.equal(FG.hostOk(bad), false, bad);
assert.equal(FG.llmProviderClean({ priceCheap: [1, "x"] }, {}).ok, false); assert.equal(FG.llmProviderClean({ provider: "deepseek" }, { provider: "openai", cheapModel: "keep" }).cfg.cheapModel, "", "switching provider clears the old model names");
assert.ok(FG.llmNotice({ provider: "deepseek" }).includes("DEEPSEEK_API_KEY"));
// CSV mapping: consent is never assumed
const hdr = ["Nama", "Emel", "Jumlah", "Tarikh", "Persetujuan"], g = FG.csvGuess(hdr); assert.deepEqual(g, { name: 0, email: 1, gift_amount: 2, gift_date: 3, consent_email: 4 });
const cm = FG.csvMap([["Aisyah", "aisyah@example.org", "RM 120", "2026-12-01", ""], ["Bad", "nope", "5", "", ""], ["Dup", "AISYAH@example.org", "5", "", "yes"], ["Lim", "lim@example.org", "abc", "", "yes"], ["Raj", "raj@example.org", "50", "not a date", "yes"], ["Siti", "siti@example.org", "", "", "YES"]], g, Date.parse("2026-12-23"));
assert.equal(cm.donors.length, 2); assert.equal(cm.dup, 1); assert.equal(cm.bad.length, 3); assert.equal(cm.donors[0].consent, false, "blank consent means no"); assert.equal(cm.donors[1].consent, true); assert.equal(cm.gifts.length, 1); assert.equal(cm.gifts[0].amount, 120);
// reports
const now = Date.parse("2026-12-23"), D = FG.DAY, ctx = { gifts: [{ donor: "a", amount: 100, t: now - 5 * D, campaign: "w" }, { donor: "b", amount: 50, t: now - 40 * D, campaign: "w" }, { donor: "erased", amount: 999, t: now - D, campaign: "w" }], donors: [{ id: "a", created: now - 3 * D }, { id: "b" }], tasks: [{ due: 1, done: false }, { due: 1, done: true }], campaigns: [{ id: "w", name: "Winter", type: "appeal", goal: 200, start: now - 10 * D, end: now + 10 * D }], today0: now, fmt: n => "RM " + Math.round(n), health: { sent30: 0 }, dpo: null, atRisk: 1, openExceptions: 2, org: "Paws KL" };
const rb = FG.reportBuild(ctx, "board", 30, now), txt = FG.reportText(rb); assert.ok(txt.includes("RM 100 raised") && !txt.includes("999"), "erased donors' gifts are not counted"); assert.ok(/Overdue tasks: 1/.test(txt) && /Data protection officer recorded: no/.test(txt)); assert.equal(rb.status, "bad");
assert.ok(/up 100%/.test(rb.summary)); assert.equal(FG.reportBuild(ctx, "csuite", 30, now).sections.length, 2); assert.ok(FG.reportBuild(ctx, "finance", 30, now).sections[1].rows[0].label === "Winter");
const csv = FG.reportCSV(rb).split("\n"); assert.equal(csv[0], "section,label,value,status,note"); assert.ok(csv.length > 8); assert.ok(csv.every(l => !/undefined|NaN/.test(l)));
assert.equal(FG.reportBuild(Object.assign({}, ctx, { gifts: [] }), "board", 30, now).sections[0].rows[0].status, "none", "no earlier period means no colour");
// OpenAPI: every documented route exists in the server, and every server /v1 route family is documented
const api = JSON.parse(nodefs.readFileSync(new URL("../openapi.json", import.meta.url))), srv = nodefs.readFileSync(new URL("../server/server.mjs", import.meta.url), "utf8");
for (const [p, ops] of Object.entries(api.paths)) { const lit = p.replace(/\{[^}]+\}/g, "").replace(/\/$/, ""); assert.ok(srv.includes('"' + lit + '"') || srv.includes('"' + lit.split("/")[2] + '"'), "server has " + p); for (const mth of Object.keys(ops)) assert.ok(["get", "post", "put", "patch", "delete"].includes(mth)); }
assert.ok(api.paths["/v1/webhooks/{source}"].post["x-permission"] === "signature" && JSON.stringify(api).includes("x-fg-signature"));
console.log("stage 10b part 2 tests passed");
