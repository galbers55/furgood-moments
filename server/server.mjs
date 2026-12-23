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
const parts0 = p => p.split("/");
const hits = new Map();   // in-memory per-IP counter, never stored
const limited = ip => { const k = ip + ":" + Math.floor(Date.now() / 60000), n = (hits.get(k) || 0) + 1; hits.set(k, n); if (hits.size > 5000) hits.clear(); return n > 60; };

function validEvent(ev) {   // strict whitelist: this endpoint is public
  if (!ev || (ev.t !== "imp" && ev.t !== "gift") || !FG.PERSONAS.includes(ev.persona) || typeof ev.holdout !== "boolean" || !ev.arms) return false;
  for (const e of Object.keys(FG.EXPERIMENTS)) if (!FG.EXPERIMENTS[e].arms.includes(ev.arms[e])) return false;
  if (ev.t === "gift" && !(ev.amount > 0 && ev.amount <= 100)) return false; return true; }
const body = req => new Promise((res, rej) => { let b = ""; req.on("data", c => { b += c; if (b.length > 20000) { rej(new Error("too large")); req.destroy(); } }); req.on("end", () => { try { res(b ? JSON.parse(b) : {}); } catch (e) { rej(e); } }); });
const send = (res, code, obj) => { res.writeHead(code, { "content-type": "application/json", "access-control-allow-origin": ORIGIN, "access-control-allow-headers": "authorization,content-type", "access-control-allow-methods": "GET,POST,DELETE,OPTIONS", "cache-control": "no-store" }); res.end(JSON.stringify(obj)); };
// Roles: FG_TOKENS="admin:tok1,fundraiser:tok2,coordinator:tok3,viewer:tok4" (FG_ADMIN_TOKEN still works as the admin token). Permissions come from fg-core.js ROLES.
const TOKENS = String(process.env.FG_TOKENS || "").split(",").map(x => x.split(":")).filter(x => x.length === 2 && FG.ROLES[x[0]] && x[1]).concat(ADMIN ? [["admin", ADMIN]] : []);
const roleOf = req => { const h = String(req.headers.authorization || ""); const m = TOKENS.find(([, t]) => ok(h, "Bearer " + t)); return m ? m[0] : null; };
const audit = (role, action, detail) => { (db.audit = db.audit || []).push({ t: Date.now(), role, action, detail: String(detail).slice(0, 200) }); if (db.audit.length > 5000) db.audit.shift(); };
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
    if (parts0(p)[2] === "teams") {   // public team endpoints (simulated gifts); a payment webhook should create real team gifts
      const pp = parts0(p), T = db.teams = db.teams || { teams: [], members: [], gifts: [] }, clean = (v, n) => String(v || "").replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, n);
      if (req.method === "GET" && pp[3]) { const st = FG.teamStats(T, pp[3]); return st ? send(res, 200, st) : send(res, 404, {}); }
      if (req.method === "GET") return send(res, 200, T.teams.map(t => { const s = FG.teamStats(T, t.id); return { id: t.id, name: t.name, pet: t.pet, goal: t.goal, raised: s.raised, members: s.members }; }));
      if (limited(ip)) return send(res, 429, { error: "slow down" }); const b = await body(req);
      if (req.method === "POST" && !pp[3]) { const name = clean(b.name, 60), me = clean(b.captain, 40), story = clean(b.story, 400), goal = Math.round(+b.goal); if (!name || !me || story.length < 20 || !(goal >= 25 && goal <= 5000)) return send(res, 400, { error: "bad team" });
        const id = "t" + (T.teams.length + 1), code = id + "m1"; T.teams.push({ id, name, story, goal, pet: clean(b.pet, 30), created: Date.now(), ends: Date.now() + 45 * 86400000, captain: code }); T.members.push({ code, team: id, name: me, goal: Math.max(25, Math.round(goal / 4)), joined: Date.now(), recruitedBy: null }); save(); return send(res, 201, { team: id, member: code }); }
      if (req.method === "POST" && pp[4] === "join") { const t = T.teams.find(x => x.id === pp[3]); const name = clean(b.name, 40), goal = Math.round(+b.goal); if (!t || !name || !(goal >= 25 && goal <= 2000)) return send(res, 400, { error: "bad join" }); const via = T.members.find(m => m.code === b.via && m.team === t.id);
        const code = t.id + "m" + (T.members.filter(m => m.team === t.id).length + 1); T.members.push({ code, team: t.id, name, goal, joined: Date.now(), recruitedBy: via ? via.code : t.captain }); save(); return send(res, 201, { member: code }); }
      if (req.method === "POST" && pp[4] === "gifts") { const t = T.teams.find(x => x.id === pp[3]); if (!t || !(b.amount >= 1 && b.amount <= 100)) return send(res, 400, { error: "bad gift" }); const via = T.members.find(m => m.code === b.via && m.team === t.id), show = b.showName === true;
        T.gifts.push({ id: "tg" + (T.gifts.length + 1), team: t.id, member: via ? via.code : null, amount: b.amount, name: show ? clean(b.name, 40) || null : null, msg: show ? clean(b.msg, 80) : "", t: Date.now(), simulated: true }); save(); return send(res, 201, {}); }
      return send(res, 404, {}); }
    if (p === "/v1/unsubscribe") { const id = u.searchParams.get("d") || "", d = db.donors.find(x => x.id === id); if (!d || !ok(u.searchParams.get("sig") || "", sign(id))) return send(res, 403, { error: "bad link" }); d.unsubscribed = true; d.consent = { email: false }; save(); return send(res, 200, { ok: true }); }
    if (p === "/v1/me") {   // donor self-service (signed link): see data, cancel monthly, erase. Mirrors the donor-portal features of big CRMs.
      const id = u.searchParams.get("d") || "", d = db.donors.find(x => x.id === id && !x.deleted); if (!d || !ok(u.searchParams.get("sig") || "", sign(id))) return send(res, 403, { error: "bad link" });
      if (req.method === "GET") return send(res, 200, { donor: publicDonor(d), gifts: db.gifts.filter(g => g.donor === id) });
      const a = await body(req);
      if (a.action === "cancel-monthly" && d.monthly) { d.monthly.cancelled = Date.now(); save(); return send(res, 200, { ok: true }); }
      if (a.action === "erase") { d.deleted = true; d.email = ""; d.name = ""; db.gifts.forEach(g => { if (g.donor === id) g.donor = "erased"; }); db.outbox = db.outbox.filter(m => m.donor !== id); save(); return send(res, 200, { ok: true }); }
      return send(res, 400, { error: "unknown action" }); }
    const role = roleOf(req); if (!role) return send(res, 401, { error: "token required" });
    const need = perm => FG.can(role, perm) ? true : (send(res, 403, { error: `role ${role} cannot ${perm}` }), false);
    const now = Date.now(), parts = p.split("/"), find = id => db.donors.find(x => x.id === id && !x.deleted);
    if (p === "/v1/donors" && req.method === "GET") { if (!need("view")) return; return send(res, 200, db.donors.filter(d => !d.deleted).map(d => { const s = FG.scoreDonor(d, db.gifts, db.model, now); return { ...publicDonor(d), segment: s.seg, pAlive: +s.palive.toFixed(3), ask: s.ask, gifts: s.st.n, total: s.st.total }; })); }
    if (parts[1] === "v1" && parts[2] === "donors" && parts[3]) { const d = find(parts[3]); if (!d) return send(res, 404, {});
      if (!parts[4] && req.method === "GET") { if (!need("view")) return; return send(res, 200, { brief: FG.brief(d, db.gifts, db.model, now), gifts: db.gifts.filter(g => g.donor === d.id), notes: (db.notes || []).filter(n => n.donor === d.id), consentLog: d.consentLog || [] }); }
      if (parts[4] === "notes" && req.method === "POST") { if (!need("edit")) return; const b = await body(req); if (!String(b.text || "").trim()) return send(res, 400, { error: "empty note" }); (db.notes = db.notes || []).push({ id: "n" + (db.notes.length + 1), donor: d.id, t: now, by: role, text: String(b.text).slice(0, 1000) }); audit(role, "note", d.id); save(); return send(res, 201, {}); }
      if (parts[4] === "consent" && req.method === "POST") { if (!need("consent")) return; const b = await body(req); if (d.unsubscribed) return send(res, 409, { error: "donor unsubscribed; only the donor can opt back in" }); if (!String(b.why || "").trim()) return send(res, 400, { error: "say how consent was given or withdrawn" });
        d.consent = { email: b.on === true, at: now }; (d.consentLog = d.consentLog || []).push({ t: now, on: b.on === true, by: role, why: String(b.why).slice(0, 200) }); audit(role, "consent", `${d.id} -> ${b.on === true}`); save(); return send(res, 200, {}); }
      if (parts[4] === "gifts" && req.method === "POST") { if (!need("gift")) return; const b = await body(req); const t = b.t ? +b.t : now; if (!(b.amount > 0 && b.amount <= 100000) || !(t > 0 && t <= now + 86400000)) return send(res, 400, { error: "bad gift" });
        db.gifts.push({ id: "g" + (db.gifts.length + 1), donor: d.id, pet: String(b.pet || "").slice(0, 30), amount: b.amount, kind: "one-time", method: String(b.method || "cash").slice(0, 20), t, campaign: String(b.campaign || "always-on").slice(0, 30), source: "offline", by: role }); audit(role, "gift", `${d.id} $${b.amount}`); save(); return send(res, 201, {}); }
      if (req.method === "DELETE") { if (!need("erase")) return; d.deleted = true; d.email = ""; d.name = ""; db.gifts.forEach(g => { if (g.donor === d.id) g.donor = "erased"; }); db.outbox = db.outbox.filter(m => m.donor !== d.id); db.notes = (db.notes || []).filter(n => n.donor !== d.id); db.tasks = (db.tasks || []).filter(t => t.donor !== d.id); audit(role, "erase", d.id); save(); return send(res, 200, {}); } }
    if (p === "/v1/tasks" && req.method === "GET") { if (!need("view")) return; const as = u.searchParams.get("assignee"); return send(res, 200, (db.tasks || []).filter(t => !as || t.assignee === as)); }
    if (p === "/v1/tasks" && req.method === "POST") { if (!need("tasks")) return; const b = await body(req); if (!find(b.donor) || !String(b.title || "").trim()) return send(res, 400, { error: "bad task" }); const t = { id: "t" + ((db.tasks = db.tasks || []).length + 1), donor: b.donor, title: String(b.title).slice(0, 140), due: +b.due || now + 3 * 86400000, assignee: ["admin", "fundraiser", "coordinator"].includes(b.assignee) ? b.assignee : role, done: false, by: role }; db.tasks.push(t); audit(role, "task", t.id); save(); return send(res, 201, t); }
    if (parts[1] === "v1" && parts[2] === "tasks" && parts[4] === "done" && req.method === "POST") { if (!need("tasks")) return; const t = (db.tasks || []).find(x => x.id === parts[3]); if (!t) return send(res, 404, {}); t.done = true; audit(role, "task-done", t.id); save(); return send(res, 200, {}); }
    if (p === "/v1/actions") { if (!need("view")) return; return send(res, 200, FG.nextBestActions(db.donors, db.gifts, db.model, now, 25)); }
    if (p === "/v1/outbox") { if (!need("view")) return; return send(res, 200, db.outbox.slice(-200)); }
    if (parts[1] === "v1" && parts[2] === "outbox" && (parts[4] === "approve" || parts[4] === "reject") && req.method === "POST") { if (!need("approve")) return; const m = db.outbox.find(x => x.id === parts[3]); if (!m || m.status !== "queued") return send(res, 404, { error: "not in queue" });
      const d = find(m.donor); if (parts[4] === "approve" && (!d || !d.consent || !d.consent.email || d.unsubscribed)) return send(res, 409, { error: "donor no longer has email consent" }); m.status = parts[4] === "approve" ? "approved" : "rejected"; if (m.status === "rejected") m.t = 0; audit(role, m.status, m.id); save(); return send(res, 200, { status: m.status }); }
    if (p === "/v1/audit") { if (!need("audit")) return; return send(res, 200, (db.audit || []).slice(-200).reverse()); }
    if (p === "/v1/stats") { if (!need("view")) return; return send(res, 200, { lift: FG.lift(db.post), donors: db.donors.filter(d => !d.deleted).length, gifts: db.gifts.length }); }
    if (p === "/v1/jobs/nightly" && req.method === "POST") { if (!need("settings")) return;   // refit the donor model, plan due messages into the review queue (never sent from here)
      const live = db.donors.filter(d => !d.deleted), rows = live.map(d => FG.donorStats(d, db.gifts, now)).filter(s => s.n && !s.monthly).map(s => ({ x: s.x, tx: s.tx, T: s.T })); let refit = false;
      if (rows.length >= 200) { const m = FG.bgnbdFit(rows); if (isFinite(m.ll)) { db.model = { r: m.r, alpha: m.alpha, a: m.a, b: m.b, n: m.n, at: now }; refit = true; } }
      const plan = FG.planMessages(db, db.model, now); plan.send.forEach(m => { m.id = "m" + (db.outbox.length + 1); m.status = "queued"; db.outbox.push(m); }); audit(role, "nightly", `${plan.send.length} queued`); save(); return send(res, 200, { refit, queued: plan.send.length, skipped: plan.skipped.length }); }
    return send(res, 404, { error: "not found" });
  })().catch(e => send(res, 400, { error: String(e.message || e) }));
}
if (process.argv[1] && process.argv[1].endsWith("server.mjs")) { const port = +process.env.PORT || 8787; http.createServer(handler).listen(port, () => console.log("Fur Good server on :" + port + (ADMIN ? "" : " (admin API disabled: set FG_ADMIN_TOKEN)"))); }
