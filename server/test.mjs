// End-to-end check of the server API on a temp file. Run: node server/test.mjs
import assert from "node:assert/strict"; import http from "node:http"; import fs from "node:fs"; import os from "node:os";
process.env.FG_DATA = os.tmpdir() + "/fg-test-" + process.pid + ".json"; process.env.FG_ADMIN_TOKEN = "t0ken"; process.env.FG_SECRET = "s3cret"; process.env.FG_TOKENS = "fundraiser:fr0,viewer:vw0,coordinator:co0";
const { handler } = await import("./server.mjs"); const FG = (await import("../fg-core.js")).default;
const srv = http.createServer(handler).listen(0); const base = "http://127.0.0.1:" + srv.address().port;
const call = async (m, p, b, h) => { const r = await fetch(base + p, { method: m, body: b ? JSON.stringify(b) : undefined, headers: h }); return { s: r.status, j: await r.json().catch(() => null) }; };
const A = { authorization: "Bearer t0ken" };
let r = await call("POST", "/v1/events", { t: "imp", persona: "heart", holdout: false, arms: { frame: "story", ladder: "mid", cta: "give" } }); assert.equal(r.s, 202);
r = await call("POST", "/v1/events", { t: "imp", persona: "evil", holdout: false, arms: { frame: "story", ladder: "mid", cta: "give" } }); assert.equal(r.s, 400);
r = await call("POST", "/v1/events", { t: "gift", persona: "heart", holdout: false, amount: 1e6, arms: { frame: "story", ladder: "mid", cta: "give" } }); assert.equal(r.s, 400);
r = await call("GET", "/experiments.json"); assert.equal(r.j.personalized.n, 1);
r = await call("POST", "/v1/gifts", { email: "a@example.org", amount: 5, kind: "monthly", pet: "Mochi", consentEmail: true }); assert.equal(r.s, 201); const manage = r.j.manage, id = r.j.donor;
assert.equal((await call("GET", "/v1/donors")).s, 401); assert.equal((await call("GET", "/v1/donors", null, { authorization: "Bearer nope" })).s, 401);
r = await call("GET", "/v1/donors", null, A); assert.equal(r.j.length, 1); assert.equal(r.j[0].segment, "monthly sponsor");
r = await call("POST", "/v1/jobs/nightly", {}, A); assert.equal(r.s, 200); assert.ok(r.j.queued >= 1, "welcome message queued");
r = await call("GET", "/v1/outbox", null, A); assert.match(r.j[0].subject, /Thank you|Mochi/); assert.ok(r.j[0].body.includes("Unsubscribe"));
r = await call("GET", manage); assert.equal(r.j.gifts.length, 1); assert.equal((await call("GET", `/v1/me?d=${id}&sig=bad`)).s, 403);
assert.equal((await call("POST", manage, { action: "cancel-monthly" })).s, 200); assert.ok((await call("GET", manage)).j.donor.monthly.cancelled);
assert.equal((await call("GET", `/v1/unsubscribe?d=${id}&sig=bad`)).s, 403);
// teams (public endpoints)
r = await call("POST", "/v1/teams", { name: "Maple Pals", captain: "Zed", story: "Raising money for Kiki's second vaccines.", goal: 300, pet: "Kiki" }); assert.equal(r.s, 201); const tid = r.j.team, cap = r.j.member;
assert.equal((await call("POST", "/v1/teams", { name: "x" })).s, 400);
assert.equal((await call("POST", `/v1/teams/${tid}/join`, { name: "Pat", goal: 100, via: cap })).s, 201);
assert.equal((await call("POST", `/v1/teams/${tid}/gifts`, { amount: 10, via: cap, showName: false, name: "Secret" })).s, 201);
assert.equal((await call("POST", `/v1/teams/${tid}/gifts`, { amount: 5000 })).s, 400);
r = await call("GET", `/v1/teams/${tid}`); assert.equal(r.j.raised, 10); assert.equal(r.j.ripple.recruited, 1); assert.equal(r.j.recent[0].name, null, "name hidden unless the giver opted in");
// staff roles
const FR = { authorization: "Bearer fr0" }, VW = { authorization: "Bearer vw0" }, CO = { authorization: "Bearer co0" };
assert.equal((await call("GET", "/v1/donors", null, VW)).s, 200);
assert.equal((await call("POST", `/v1/donors/${id}/notes`, { text: "x" }, VW)).s, 403, "viewer cannot add notes");
assert.equal((await call("POST", `/v1/donors/${id}/notes`, { text: "Prefers phone calls" }, FR)).s, 201);
assert.equal((await call("POST", `/v1/donors/${id}/consent`, { on: true }, FR)).s, 400, "consent change needs a reason");
assert.equal((await call("POST", `/v1/donors/${id}/consent`, { on: false, why: "asked at event" }, FR)).s, 200);
assert.equal((await call("POST", `/v1/donors/${id}/gifts`, { amount: 25, method: "check" }, FR)).s, 201);
assert.equal((await call("POST", `/v1/donors/${id}/gifts`, { amount: -5 }, FR)).s, 400);
assert.equal((await call("POST", `/v1/donors/${id}/gifts`, { amount: 5 }, CO)).s, 403, "coordinator cannot record gifts");
r = await call("POST", "/v1/tasks", { donor: id, title: "Call about monthly gift", assignee: "coordinator" }, CO); assert.equal(r.s, 201);
assert.equal((await call("POST", `/v1/tasks/${r.j.id}/done`, {}, CO)).s, 200); assert.equal((await call("GET", "/v1/tasks?assignee=coordinator", null, VW)).j[0].done, true);
assert.equal((await call("DELETE", `/v1/donors/${id}`, null, FR)).s, 403, "only admin erases");
assert.equal((await call("GET", "/v1/audit", null, FR)).s, 403); r = await call("GET", "/v1/audit", null, A); assert.ok(r.j.some(a => a.action === "consent" && a.role === "fundraiser"));
// approval path: re-consent is needed before a queued message can be approved
r = await call("GET", "/v1/outbox", null, A); const q = r.j.find(m => m.status === "queued"); assert.equal((await call("POST", `/v1/outbox/${q.id}/approve`, {}, FR)).s, 409, "no consent -> cannot approve");
assert.equal((await call("POST", `/v1/outbox/${q.id}/reject`, {}, FR)).j.status, "rejected");
r = await call("POST", manage, { action: "erase" }); assert.equal(r.s, 200); assert.equal((await call("GET", "/v1/donors", null, A)).j.length, 0);
assert.ok(!fs.readFileSync(process.env.FG_DATA, "utf8").includes("a@example.org"), "email erased from store");
console.log("server tests passed"); srv.close(); fs.unlinkSync(process.env.FG_DATA);
