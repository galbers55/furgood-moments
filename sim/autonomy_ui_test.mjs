// UI test for Autonomy mode in staff.html. Needs Playwright. Run: node sim/autonomy_ui_test.mjs
import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import assert from "node:assert/strict"; import { createRequire } from "node:module";
const require = createRequire(import.meta.url); const { chromium } = require("playwright");
const setRole = async (pg, v) => { await pg.evaluate(() => { document.getElementById("prof").open = true; }); await pg.selectOption("#role", v); await pg.evaluate(() => { document.getElementById("prof").open = false; }); };
const root = path.resolve(new URL("..", import.meta.url).pathname), types = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json" };
const srv = http.createServer((q, r) => { const f = path.join(root, q.url.split("?")[0].replace(/^\/$/, "/staff.html")); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "content-type": types[path.extname(f)] || "application/octet-stream" }); r.end(d); }); }).listen(0);
const url = "http://127.0.0.1:" + srv.address().port + "/staff.html"; const ext = [];
const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: 1200, height: 1000 } }), errs = []; page.on("pageerror", e => errs.push(e.message)); page.on("request", r => { if (!r.url().startsWith(url.slice(0, 22)) && !r.url().startsWith("data:")) ext.push(r.url()); });
const S = () => page.evaluate(() => JSON.parse(JSON.stringify(window.__staff.S())));
await page.goto(url); await page.waitForSelector("h2"); await page.click("[data-signin=u-ana]", { timeout: 1500 }).catch(() => {}); await setRole(page, "admin"); await page.click("#tabs button[data-k=autopilot]");
let t = await page.innerText("main"); for (const x of ["Autonomy mode", "Audit queue", "Check a draft"]) assert.ok(t.includes(x), x);
const titles = await page.$$eval("main > details.dr > summary .ttl", a => a.map(x => x.textContent)); assert.ok(titles.indexOf("Prospecting") < 3 && titles.indexOf("Autonomy mode") > titles.indexOf("Prospecting"), "prospecting stays near the top: " + titles);
assert.equal((await S()).policy.mode || "guided", "guided", "shipped in Guided mode");
// honest wording is on the page
await page.click("details.dr > summary:has-text('Autonomy mode')"); t = await page.innerText("main"); assert.ok(/simulated/.test(t) && /live monitoring/.test(t) && /cannot judge/.test(t), "honest banner");
await page.click("button:text-is('Autonomous')"); await page.waitForTimeout(150); assert.equal((await S()).policy.mode, "autonomous");
await page.click("button:has-text('Run a simulated night')"); await page.waitForTimeout(500);
let s = await S(); assert.ok(s.lastAutonomy.auto > 20, "sends by itself: " + s.lastAutonomy.auto); assert.ok(s.ledger.length > 20); assert.ok((s.auditQ || []).filter(a => a.status === "pending").length > 3, "audit sample filled");
assert.ok(s.outbox.filter(m => m.auto && m.step !== "yearend").every(m => /Unsubscribe/.test(m.body)));
// exceptions carry a reason code
assert.ok(s.exceptions.some(e => e.code === "major"), "high-value donors still go to a person");
// today tiles
await page.click("#tabs button[data-k=today]"); t = await page.innerText("main"); assert.ok(/Autonomy rate/.test(t) && /Audit pass rate/.test(t), "tiles on the board");
// audit: fundraiser may review, only admin sees mode switch and thresholds
await setRole(page, "fundraiser"); await page.click("#tabs button[data-k=autopilot]"); t = await page.innerText("main"); assert.ok(/Audit queue/.test(t) && !/Thresholds/.test(t));
assert.equal((await page.$$("button:text-is('Autonomous')")).length, 0, "fundraiser cannot flip the mode"); assert.equal(await page.$$eval("[disabled]", a => a.length), 0);
await page.evaluate(() => { const S = window.__staff.S(); S.policy.autonomy = Object.assign({}, S.policy.autonomy, { minReviews: 5, floor: 0.9 }); window.__staff.save && window.__staff.save(); });
await page.click("#tabs button[data-k=donors]"); await page.click("#tabs button[data-k=autopilot]");
for (let i = 0; i < 5; i++) { const btn = (await page.$$("button:text-is('Fail')"))[0]; assert.ok(btn, "a Fail button"); const d = await page.$("details.dr:has(summary:has-text('Audit queue'))"); if (!(await d.getAttribute("open")) && (await d.getAttribute("open")) !== "") await page.click("details.dr > summary:has-text('Audit queue')"); await btn.click(); await page.waitForTimeout(150); }
s = await S(); assert.ok(s.policy.autonomy.downshift, "failed audits pause the journeys"); assert.equal(s.policy.mode, "autonomous");
t = await page.innerText("main"); assert.ok(/Paused to Suggest/.test(t), "banner says why");
const before = (await S()).outbox.length; await page.click("button:has-text('Run a simulated night')"); // fundraiser has approve: the night runs, but nothing sends by itself
await page.waitForTimeout(400); const sentAfter = (await S()).outbox.slice(before).filter(m => m.auto && m.step !== "yearend").length; assert.equal(sentAfter, 0, "downshift holds everything at Suggest");
await setRole(page, "admin"); await page.click("#tabs button[data-k=autopilot]"); await page.click("button:has-text('Clear and restart')"); await page.waitForTimeout(150); s = await S(); assert.equal(s.policy.autonomy.downshift, null);
// the accuracy check, on a bad draft and on a good one
await page.click("details.dr > summary:has-text('Check a draft')"); await page.fill('textarea[aria-label="Draft body"]', "Hi friend,\n\nMochi had surgery. Your gift is tax-deductible. Give $999 now!!"); await page.click("button:text-is('Check')"); t = await page.innerText("main"); assert.ok(/Would go to a person/.test(t) && /tax-deductible/.test(t) && /999/.test(t));
await page.fill('textarea[aria-label="Draft body"]', "Hi friend,\n\nThank you for your gift. It goes straight to the animals in our care.\n\nWith gratitude"); await page.click("button:text-is('Check')"); assert.ok(/Would pass the accuracy check/.test(await page.innerText("main")));
// kill switch still wins
await page.click("button:has-text('Kill switch')"); await page.waitForTimeout(100); assert.equal((await S()).policy.kill, true);
assert.deepEqual(errs, [], "no page errors"); assert.deepEqual(ext, [], "no external requests"); console.log("autonomy UI tests passed"); await browser.close(); srv.close();
