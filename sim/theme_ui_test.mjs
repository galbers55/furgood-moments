// Stage 17: light default, System/Light/Dark switch on every page, one shared key, applied before first paint. Needs Playwright.
import { createRequire } from "node:module"; import assert from "node:assert/strict"; import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url"; const { chromium } = createRequire(import.meta.url)("playwright");
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split("?")[0])); fs.readFile(f, (e, b) => { if (e) { r.statusCode = 404; r.end(); } else { r.setHeader("content-type", f.endsWith(".html") ? "text/html" : f.endsWith(".css") ? "text/css" : f.endsWith(".js") ? "text/javascript" : "application/octet-stream"); r.end(b); } }); }).listen(0);
const base = "http://localhost:" + srv.address().port + "/";
const b = await chromium.launch(); const pages = ["index", "team", "crm", "rescuer", "appeal", "staff"];
// 1. A device that prefers dark still gets LIGHT by default.
let ctx = await b.newContext({ colorScheme: "dark", viewport: { width: 1200, height: 800 } }); let p = await ctx.newPage();
for (const n of pages) { await p.goto(base + n + ".html"); assert.equal(await p.evaluate(() => document.documentElement.dataset.theme), "light", n + " default is light even on a dark device"); assert.equal(await p.locator("#fgtheme").count(), 1, n + " has the switch"); assert.ok(await p.locator("#fgtheme").isVisible(), n + " switch visible"); assert.deepEqual(await p.locator("#fgtheme option").allTextContents(), ["Light", "Dark", "Match my device"]); }
// 2. theme.js is the first script in <head>, synchronous: no flash.
for (const n of pages) { const h = fs.readFileSync(path.join(root, n + ".html"), "utf8"); const head = h.slice(h.indexOf("<head"), h.indexOf("</head>")); const first = head.match(/<script\b[^>]*>/); assert.ok(first && /src="theme\.js"/.test(first[0]) && !/async|defer/.test(first[0]), n + ": theme.js first and sync"); }
// 3. Choice carries across pages through one key.
await p.goto(base + "index.html"); await p.selectOption("#fgtheme", "dark"); assert.equal(await p.evaluate(() => localStorage.getItem("fg_theme")), "dark");
for (const n of pages) { await p.goto(base + n + ".html"); assert.equal(await p.evaluate(() => document.documentElement.dataset.theme), "dark", n + " follows dark"); assert.equal(await p.locator("#fgtheme").inputValue(), "dark"); }
const bg = await p.evaluate(() => getComputedStyle(document.body).backgroundColor); assert.ok(/^rgb\((\d+), (\d+), (\d+)\)$/.exec(bg).slice(1).every(x => +x < 60), "staff dark bg " + bg);
// 4. Match my device follows the system, live.
await p.selectOption("#fgtheme", "auto"); assert.equal(await p.evaluate(() => document.documentElement.dataset.theme), "dark");
await p.emulateMedia({ colorScheme: "light" }); await p.waitForFunction(() => document.documentElement.dataset.theme === "light"); assert.equal(await p.evaluate(() => document.documentElement.dataset.theme), "light");
await p.selectOption("#fgtheme", "light"); await p.emulateMedia({ colorScheme: "dark" }); await p.waitForTimeout(300); assert.equal(await p.evaluate(() => document.documentElement.dataset.theme), "light", "explicit light ignores the device");
// 5. Old stored values still work (previous staff app stored auto/light/dark).
await p.evaluate(() => localStorage.setItem("fg_theme", "bogus")); await p.reload(); assert.equal(await p.evaluate(() => document.documentElement.dataset.theme), "light");
// 6. Phone width: switch still visible and no sideways scroll.
await ctx.close(); ctx = await b.newContext({ viewport: { width: 390, height: 800 } }); p = await ctx.newPage();
for (const n of pages) { await p.goto(base + n + ".html"); if (n === "staff") await p.click("[data-signin=u-ana]"); assert.ok(await p.locator("#fgtheme").isVisible(), n + " phone switch"); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), n + " no horizontal scroll"); }
await b.close(); srv.close(); console.log("theme UI tests passed");
