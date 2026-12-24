// Stage 10 UI test: tiles, drawers, colours with words, thank-you voice, campaign appeal page and gift import. Needs Playwright (npm i -D playwright). Run: node sim/roles_ui_test.mjs
import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import assert from "node:assert/strict"; import { createRequire } from "node:module";
const require = createRequire(import.meta.url); const { chromium } = require("playwright");
const setRole = async (pg, v) => { await pg.evaluate(() => { document.getElementById("prof").open = true; }); await pg.selectOption("#role", v); await pg.evaluate(() => { document.getElementById("prof").open = false; }); };
const root = path.resolve(new URL("..", import.meta.url).pathname), types = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json" };
const srv = http.createServer((q, r) => { const f = path.join(root, q.url.split("?")[0].replace(/^\/$/, "/staff.html")); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "content-type": types[path.extname(f)] || "application/octet-stream" }); r.end(d); }); }).listen(0);
const base = "http://127.0.0.1:" + srv.address().port + "/";
const browser = await chromium.launch();
const ctx = await browser.newContext(), page = await ctx.newPage(), errs = []; page.on("pageerror", e => errs.push(e.message));
await page.goto(base + "staff.html"); await page.waitForSelector("h2"); await page.click("[data-signin=u-ana]", { timeout: 1500 }).catch(() => {}); await setRole(page, "admin");
// tiles + drawers: collapsed by default, and every coloured thing carries a symbol and a word
assert.ok(await page.$$eval(".tile", a => a.length) >= 5); assert.ok(await page.$$eval("details.dr", a => a.length) >= 2);
assert.equal(await page.$$eval("details.gc[open]", a => a.length), 0, "group cards start closed");
assert.ok(!(await page.locator("details.gc >> nth=0").locator("button.primary").isVisible()), "approve is behind the drawer");
assert.deepEqual(await page.$$eval(".st", a => a.filter(x => !/^[✓▲✕•] \S/.test(x.textContent.trim())).map(x => x.textContent)), [], "status chips have a symbol and a word");
// organization tile is locked: no controls on it in customize mode
await page.click("button:has-text('Customize')"); assert.equal(await page.$$eval(".tile:has(.lock) .tctl", a => a.length), 0);
const n0 = await page.$$eval(".tile", a => a.length); await page.selectOption('select[aria-label="Tile to add"]', "weekly"); await page.click("button:has-text('Add tile')"); assert.equal(await page.$$eval(".tile", a => a.length), n0 + 1);
await page.click('button[aria-label="Size M for Giving by week"]'); assert.ok(await page.$eval(".tile[aria-label='Giving by week']", e => e.classList.contains("M"))); await page.click("button:has-text('Done')");
await page.reload(); await page.waitForSelector("h2"); await setRole(page, "admin"); assert.equal(await page.$$eval(".tile", a => a.length), n0 + 1, "layout is saved");
// a coordinator cannot see money tiles, and has own layout
await setRole(page, "coordinator"); const ct = await page.$$eval(".tile", a => a.map(x => x.getAttribute("aria-label"))); assert.ok(!ct.some(x => /Raised|Appeal|at risk/.test(x)), "no money tiles without the money permission");
await setRole(page, "admin");
// autopilot: prospecting is a drawer near the top, not at the bottom
await page.click("#tabs button[data-k=autopilot]"); const titles = await page.$$eval("details.dr > summary .ttl", a => a.map(x => x.textContent)); assert.ok(titles.indexOf("Prospecting") >= 0 && titles.indexOf("Prospecting") <= 2, "prospecting is near the top: " + titles);
// thank-you voice in Settings
await page.click("#tabs button[data-k=settings]"); await page.click("details.dr > summary:has-text('Thank-you voice')"); const pv = await page.$eval("details.dr[open] pre.pv", e => e.textContent); assert.ok(/Margaret/.test(pv) && /real gratitude/.test(pv) && pv.split("\n\n").length >= 6, "long letter for a major gift");
// campaign page and import
await page.click("#tabs button[data-k=campaigns]"); await page.click("tbody tr:has-text('Winter')"); const href = await page.$eval("a:has-text('Open the page')", a => a.href); assert.ok(/appeal\.html\?c=winter#d=/.test(href));
const ap = await ctx.newPage(); ap.on("pageerror", e => errs.push("appeal " + e.message)); await ap.goto(href); await ap.waitForSelector("#t"); assert.equal(await ap.textContent("#t"), "Winter vet fund");
await ap.click("#amts button:nth-child(4)"); await ap.click("#go"); assert.ok(/gratitude/.test(await ap.textContent("#msg"))); assert.equal(await ap.$eval("#mk", e => e.checked), false, "marketing box is never pre-ticked");
await page.reload(); await page.waitForSelector("h2"); await page.waitForTimeout(500); assert.ok(await page.evaluate(() => window.__staff.S().gifts.some(g => g.source === "appeal-page" && g.campaign === "winter" && g.donor === "anon")), "anonymous gift imported with no donor created");

// Malaysia fit: default region, ringgit, settings drawers, calendar draft, PDPA export
await setRole(page, "admin"); await page.click("#tabs button[data-k=today]"); assert.ok(/RM \d/.test(await page.innerText("main")), "ringgit shown by default");
await page.click("#tabs button[data-k=settings]"); const st2 = await page.$$eval("details.dr > summary .ttl", a => a.map(x => x.textContent)); for (const t of ["Region and language", "Campaign calendar", "Channels", "Data protection (Malaysia PDPA)"]) assert.ok(st2.includes(t), t);
await page.click("details.dr > summary:has-text('Campaign calendar')"); await page.click("details.dr[open] tr:has-text('Hari Raya Aidilfitri') button:has-text('Create draft campaign')");
const dr = await page.evaluate(() => window.__staff.S().campaigns.filter(c => c.festival === "raya").map(c => [c.name, c.page])); assert.deepEqual(dr, [["Hari Raya Aidilfitri appeal (draft)", "giving-day"]]);
await page.click("details.dr > summary:has-text('Channels')"); assert.ok(/WhatsApp[\s\S]*Email/.test(await page.innerText("main")), "WhatsApp listed before email");
await page.click("details.dr > summary:has-text('Data protection')"); assert.ok(/DPO missing/.test(await page.innerText("main"))); await page.fill('input[aria-label="Data protection officer name"]', "A. Rahman"); await page.fill('input[aria-label="Data protection officer email"]', "dpo@example.org"); await page.click("details.dr:has(summary:has-text('Data protection')) button:text-is('Save')");
await page.click("details.dr > summary:has-text('Data protection')"); assert.ok(/DPO recorded/.test(await page.innerText("main")));
const [dl] = await Promise.all([page.waitForEvent("download"), page.click("button:has-text('Download this person')")]); assert.ok(/^person-/.test(dl.suggestedFilename()), "portability export");
assert.ok(await page.evaluate(() => window.__staff.S().audit.some(a => /export-person/.test(a.action || a.what || JSON.stringify(a)))), "export is audited");

// Reports and Connect (stage 10b)
await page.click("#tabs button[data-k=reports]"); await page.click("details.dr > summary:has-text('Written reports')"); assert.ok(/Board summary/.test(await page.innerText("main")) && /Decisions needed/.test(await page.innerText("main")));
await page.click("details.dr > summary:has(.ttl:text-is('Send and schedule'))");  await page.fill('textarea[aria-label="Recipients"]', "board@example.org, ceo@example.org"); await page.locator("details.dr:has(.ttl:text-is('Send and schedule')) button:has-text('Send now')").click();
assert.equal(await page.evaluate(() => window.__staff.S().outbox.filter(m => m.journey === "report" && m.simulated).length), 2, "simulated send recorded");
await page.click("#tabs button[data-k=connect]"); assert.ok(/Not built/.test(await page.innerText("main")), "connectors are honest about status");
await page.click("details.dr > summary:has-text('Import a CSV')");
await setRole(page, "coordinator"); assert.equal(await page.$$eval("#tabs button[data-k=connect], #tabs button[data-k=reports]", a => a.length), 0, "coordinator sees neither");
await setRole(page, "viewer"); await page.click("#tabs button[data-k=reports]"); assert.ok(!/Send and schedule|Download CSV/.test(await page.innerText("main")), "viewer cannot send or export reports"); await setRole(page, "admin");
await page.click("#tabs button[data-k=settings]"); await page.click("details.dr > summary:has-text('AI provider and model tiers')"); assert.equal(await page.inputValue('input[aria-label="Cheap model name"]'), "claude-haiku-5-5");
await page.selectOption('select[aria-label="AI provider"]', "custom"); await page.fill('input[aria-label="Provider base URL"]', "http://bad.example.com"); await page.click("button:has-text('Save provider and models')"); assert.ok(/https/.test(await page.innerText("#toast")), "http URL refused");
assert.deepEqual(errs, []); console.log("stage 10 UI tests passed"); await browser.close(); srv.close();
