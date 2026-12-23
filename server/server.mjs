// Fur Good backend: a small donor system of record with learning A/B, scoring and journey planning.
// Zero dependencies (Node 20+). Storage is one JSON file, enough for a few thousand donors; swap `store` for SQLite/D1 to scale.
// Secrets come from the environment only: FG_ADMIN_TOKEN (admin API), FG_SECRET (signs unsubscribe/self-service links).
// Payments are simulated: a real deployment creates gifts only from a verified payment-processor webhook, never from the browser.
import http from "node:http";
import fs from "node:fs";
import crypto from "node:crypto";
import FG from "../fg-core.js";

const FILE = process.env.FG_DATA || new URL("./data.json", import.meta.url).pathname;
const ADMIN = process.env.FG_ADMIN_TOKEN || "", SECRET = process.env.FG_SECRET || crypto.randomBytes(16).toString("hex");
const ORIGIN = process.env.FG_ORIGIN || "*";   // set to your site, e.g. https://example.org
let db = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, "utf8")) : { donors: [], gifts: [], outbox: [], post: FG.newPost(), model: null, shelter: "Your shelter" };
const save = () => { fs.writeFileSync(FILE + ".tmp", JSON.stringify(db)); fs.renameSync(FILE + ".tmp", FILE); };
const sign = id => crypto.createHmac("sha256", SECRET).update(id).digest("hex").slice(0, 24);
const ok = (a, b) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && crypto.timingSafeEqual(x, y); };
const hits = new Map();   // in-memory per-IP counter, never stored
const limited = ip => { const k = ip + ":" + Math.floor(Date.now() / 60000), n = (hits.get(k) || 0) + 1; hits.set(k, n); if (hits.size > 5000) hits.clear(); return n > 60; };

function validEvent(ev) {   // strict whitelist: this endpoint is public
  if (!ev || (ev.t !== "imp" && ev.t !== "gift") || !FG.PERSONAS.includes(ev.persona) || typeof ev.holdout !== "boolean" || !ev.arms) return false;
  for (const e of Object.keys(FG.EXPERIMENTS)) if (!FG.EXPERIMENTS[e].arms.includes(ev.arms[e])) return false;
  if (ev.t === "gift" && !(ev.amount > 0 && ev.amount <= 100)) return false; return true; }
const body = req => new Promise((res, rej) => { let b = ""; req.on("data", c => { b += c; if (b.length > 20000) { rej(new Error("too large")); req.destroy(); } }); req.on("end", () => { try { res(b ? JSON.parse(b) : {}); } catch (e) { rej(e); } }); });
const send = (res, code, obj) => { res.writeHead(code, { "content-type": "application/json", "access-control-allow-origin": ORIGIN, "access-control-allow-headers": "authorization,content-type", "access-control-allow-methods": "GET,POST,DELETE,OPTIONS", "cache-control": "no-store" }); res.end(JSON.stringify(obj)); };
const admin = req => ADMIN && ok(String(req.headers.authorization || ""), "Bearer " + ADMIN);
const publicDonor = d => ({ id: d.id, name: d.name, email: d.email, consent: d.consent, monthly: d.monthly || null, unsubscribed: !!d.unsubscribed });

export function handler(req, res) {
  const u = new URL(req.url, "http://x"), p = u.pathname, ip = req.socket.remoteAddress || "";
  if (req.method === "OPTIONS") return send(res, 204, {});
  (async () => {
    if (p === "/experiments.json" && req.method === "GET") return send(res, 200, db.post);
    if (p === "/v1/events" && req.method === "POST") { if (limited(ip)) return send(res, 429, { error: "slow down" }); const ev = await body(req); if (!validEvent(ev)) return send(res, 400, { error: "bad event" }); FG.ingest(db.post, ev); save(); return send(res, 202, {}); }
    if (p === "/v1/gifts" && req.method === "POST") {   // widget demo path. SIMULATED: no money moves.
      if (limited(ip)) return send(res, 429, { error: "slow down" }); const g = await body(req);
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(g.email || "") || !(g.amount > 0 && g.amount <= 100) || !["one-time", "monthly"].includes(g.kind)) return send(res, 400, { error: "bad gift" });
      const email = g.email.toLowerCase().slice(0, 120); let d = db.donors.find(x => x.email === email && !x.deleted);
      if (!d) { d = { id: "d" + (db.donors.length + 1), name: String(g.name || "friend").slice(0, 40), email, consent: { email: false }, created: Date.now(), tzMin: Math.max(-720, Math.min(840, +g.tzMin || 0)), source: String(g.source || "direct").slice(0, 20), motive: FG.MOTIVES[g.motive] ? g.motive : undefined }; db.donors.push(d); }
      if (g.consentEmail === true && !d.consent.email) d.consent = { email: true, at: Date.now() };
      if (g.kind === "monthly") d.monthly = { amount: g.amount, since: Date.now(), cancelled: null, pet: String(g.pet || "").slice(0, 30) };
      db.gifts.push({ id: "g" + (db.gifts.length + 1), donor: d.id, pet: String(g.pet || "").slice(0, 30), amount: g.amount, kind: g.kind, t: Date.now(), campaign: "widget", source: d.source, simulated: true }); save(); return send(res, 201, { donor: d.id, manage: `/v1/me?d=${d.id}&sig=${sign(d.id)}` }); }
    if (p === "/v1/unsubscribe") { const id = u.searchParams.get("d") || "", d = db.donors.find(x => x.id === id); if (!d || !ok(u.searchParams.get("sig") || "", sign(id))) return send(res, 403, { error: "bad link" }); d.unsubscribed = true; d.consent = { email: false }; save(); return send(res, 200, { ok: true }); }
    if (p === "/v1/me") {   // donor self-service (signed link): see data, cancel monthly, erase. Mirrors the donor-portal features of big CRMs.
      const id = u.searchParams.get("d") || "", d = db.donors.find(x => x.id === id && !x.deleted); if (!d || !ok(u.searchParams.get("sig") || "", sign(id))) return send(res, 403, { error: "bad link" });
      if (req.method === "GET") return send(res, 200, { donor: publicDonor(d), gifts: db.gifts.filter(g => g.donor === id) });
      const a = await body(req);
      if (a.action === "cancel-monthly" && d.monthly) { d.monthly.cancelled = Date.now(); save(); return send(res, 200, { ok: true }); }
      if (a.action === "erase") { d.deleted = true; d.email = ""; d.name = ""; db.gifts.forEach(g => { if (g.donor === id) g.donor = "erased"; }); db.outbox = db.outbox.filter(m => m.donor !== id); save(); return send(res, 200, { ok: true }); }
      return send(res, 400, { error: "unknown action" }); }
    if (!admin(req)) return send(res, 401, { error: "admin token required" });
    const now = Date.now();
    if (p === "/v1/donors" && req.method === "GET") return send(res, 200, db.donors.filter(d => !d.deleted).map(d => { const s = FG.scoreDonor(d, db.gifts, db.model, now); return { ...publicDonor(d), segment: s.seg, pAlive: +s.palive.toFixed(3), ask: s.ask, gifts: s.st.n, total: s.st.total }; }));
    if (p.startsWith("/v1/donors/") && req.method === "GET") { const d = db.donors.find(x => x.id === p.split("/")[3] && !x.deleted); return d ? send(res, 200, { brief: FG.brief(d, db.gifts, db.model, now), gifts: db.gifts.filter(g => g.donor === d.id) }) : send(res, 404, {}); }
    if (p === "/v1/actions") return send(res, 200, FG.nextBestActions(db.donors, db.gifts, db.model, now, 25));
    if (p === "/v1/outbox") return send(res, 200, db.outbox.slice(-200));
    if (p === "/v1/stats") return send(res, 200, { lift: FG.lift(db.post), donors: db.donors.filter(d => !d.deleted).length, gifts: db.gifts.length });
    if (p === "/v1/jobs/nightly" && req.method === "POST") {   // refit the donor model, plan due messages (to the review queue, never sent)
      const live = db.donors.filter(d => !d.deleted), rows = live.map(d => FG.donorStats(d, db.gifts, now)).filter(s => s.n && !s.monthly).map(s => ({ x: s.x, tx: s.tx, T: s.T })); let refit = false;
      if (rows.length >= 200) { const m = FG.bgnbdFit(rows); if (isFinite(m.ll)) { db.model = { r: m.r, alpha: m.alpha, a: m.a, b: m.b, n: m.n, at: now }; refit = true; } }
      const plan = FG.planMessages(db, db.model, now); plan.send.forEach(m => { m.status = "queued"; db.outbox.push(m); }); save(); return send(res, 200, { refit, queued: plan.send.length, skipped: plan.skipped.length }); }
    return send(res, 404, { error: "not found" });
  })().catch(e => send(res, 400, { error: String(e.message || e) }));
}
if (process.argv[1] && process.argv[1].endsWith("server.mjs")) { const port = +process.env.PORT || 8787; http.createServer(handler).listen(port, () => console.log("Fur Good server on :" + port + (ADMIN ? "" : " (admin API disabled: set FG_ADMIN_TOKEN)"))); }
