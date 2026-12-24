// Role visibility test for staff.html. Needs Playwright (npm i -D playwright). Run: node sim/roles_ui_test.mjs
// For every role and tab: no visible control is disabled (what a role cannot use is not drawn), no "null/undefined", tabs match the permission table,
// contact details only where the role has "pii", amounts only where it has "money". The server enforces the same table (server/test.mjs).
import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import assert from "node:assert/strict"; import { createRequire } from "node:module";
const require = createRequire(import.meta.url); const { chromium } = require("playwright"); const FG = (await import("../fg-core.js")).default;
const setRole = async (pg, v) => { await pg.evaluate(() => { document.getElementById("prof").open = true; }); await pg.selectOption("#role", v); await pg.evaluate(() => { document.getElementById("prof").open = false; }); };
const root = path.resolve(new URL("..", import.meta.url).pathname), types = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json" };
const srv = http.createServer((q, r) => { const f = path.join(root, q.url.split("?")[0].replace(/^\/$/, "/staff.html")); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "content-type": types[path.extname(f)] || "application/octet-stream" }); r.end(d); }); }).listen(0);
const url = "http://127.0.0.1:" + srv.address().port + "/staff.html";
const TABPERM = { today: "view", autopilot: "approve", donors: "view", tasks: "view", calls: "pii", messages: "approve", campaigns: "money", reports: "money", data: "export", connect: "settings", audit: "audit", settings: "settings", access: "users" };
const browser = await chromium.launch(), page = await browser.newPage(), errs = []; page.on("pageerror", e => errs.push(e.message)); page.on("dialog", d => d.accept());
await page.goto(url); await page.waitForSelector("h2"); await page.click("[data-signin=u-ana]", { timeout: 1500 }).catch(() => {});
for (const role of Object.keys(FG.ROLES)) { await setRole(page, role); await page.waitForTimeout(100);
  const tabs = await page.$$eval("#tabs button", b => b.map(x => x.dataset.k)), want = Object.keys(TABPERM).filter(k => FG.can(role, TABPERM[k])); assert.deepEqual([...tabs].sort(), [...want].sort(), `${role}: tabs`);
  for (const k of tabs) { await page.click(`#tabs button[data-k=${k}]`); await page.waitForTimeout(150);
    const r = await page.evaluate(() => { const m = document.getElementById("main"), t = m.innerText; return { dis: m.querySelectorAll("[disabled]").length, bad: /\bnull\b|undefined|NaN|\[object/.test(t), emails: (t.match(/[\w.+-]+@[\w-]+\.\w+/g) || []).length }; });
    assert.equal(r.dis, 0, `${role}/${k}: disabled controls are visible`); assert.ok(!r.bad, `${role}/${k}: bad text`); if (!FG.can(role, "pii")) assert.equal(r.emails, 0, `${role}/${k}: contact details shown without pii`); }
  if (tabs.includes("campaigns")) { await page.click("#tabs button[data-k=campaigns]"); await page.click("text=Winter vet fund"); await page.waitForTimeout(150); const dd = await page.evaluate(() => document.getElementById("main").querySelectorAll("[disabled]").length); assert.equal(dd, 0, `${role}: campaign detail has disabled controls`); }
  if (tabs.includes("donors")) { await page.click("#tabs button[data-k=donors]"); await page.click("tbody tr"); await page.waitForTimeout(200);
    const d = await page.evaluate(() => { const t = document.getElementById("dlg"); return { dis: t.querySelectorAll("[disabled]").length, heads: [...t.querySelectorAll("h3")].map(h => h.textContent), email: /[\w.+-]+@[\w-]+\.\w+/.test(t.innerText), money: /\$\d/.test(t.innerText) }; });
    assert.equal(d.dis, 0, `${role}: donor dialog has disabled controls`); assert.equal(d.email, FG.can(role, "pii"), `${role}: email in dialog`); assert.equal(d.money, FG.can(role, "money"), `${role}: amounts in dialog`);
    assert.equal(d.heads.includes("Privacy"), FG.can(role, "erase")); assert.equal(d.heads.includes("Consent"), FG.can(role, "consent")); assert.equal(d.heads.includes("Notes"), FG.can(role, "notes")); await page.keyboard.press("Escape"); } }
assert.deepEqual(errs, []); console.log("role UI tests passed"); await browser.close(); srv.close();
