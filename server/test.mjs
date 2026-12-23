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
// autopilot
r = await call("POST", "/v1/gifts", { email: "b@example.org", amount: 10, kind: "one-time", pet: "Kiki", consentEmail: true }); const idB = r.j.donor;
r = await call("GET", "/v1/autopilot", null, FR); assert.equal(r.s, 200); assert.ok(r.j.rules.every(x => x.level !== "auto"), "defaults are never auto");
assert.equal((await call("POST", "/v1/autopilot/policy", { levels: { thanks24: "auto" } }, FR)).s, 403, "only admin sets policy");
assert.equal((await call("POST", "/v1/autopilot/policy", { levels: { thanks24: "yolo" } }, A)).s, 400);
r = await call("POST", "/v1/jobs/nightly", {}, A); assert.equal(r.j.autopilot.sent, 0, "default suggest sends nothing");
assert.equal((await call("POST", "/v1/autopilot/policy", { levels: { thanks24: "auto" }, g: { dailySendCap: 99999, maxAsk: 1 } }, A)).s, 200); r = await call("GET", "/v1/autopilot", null, A); assert.equal(r.j.g.dailySendCap, 500, "limits are clamped"); assert.equal(r.j.g.maxAsk, 3);
assert.equal((await call("POST", "/v1/autopilot/policy", { kill: true }, A)).s, 200); r = await call("POST", "/v1/jobs/nightly", {}, A); assert.equal(r.j.autopilot.sent, 0, "kill switch blocks sends");
// prospects: needs a legal basis; first touch is always a draft for a person and rate limited
r = await call("POST", "/v1/prospects", { rows: [{ org: "Paws Vet", contact: "Sam", email: "sam@paws.example", source: "referral", basis: "b2b-contact", category: "veterinary", local: true }, { org: "NoBasis Co", email: "x@nb.example", source: "other", category: "corporate" }, { org: "", email: "bad" }] }, A); assert.equal(r.j.added, 2); assert.equal(r.j.bad, 1);
r = await call("GET", "/v1/prospects", null, FR); const pv = r.j.cold.find(x => x.org === "Paws Vet"), nb = r.j.cold.find(x => x.org === "NoBasis Co"); assert.ok(pv.fit.score >= 80); assert.ok(nb.fit.blocked);
assert.equal((await call("POST", "/v1/prospects/draft", { id: nb.id }, FR)).s, 409, "no basis, no draft"); assert.equal((await call("POST", "/v1/prospects/draft", { id: pv.id }, FR)).s, 201);
r = await call("GET", "/v1/exceptions", null, FR); const ex = r.j.find(e => e.kind === "prospect"); assert.ok(ex && /STOP/.test(ex.body)); assert.equal((await call("POST", `/v1/exceptions/${ex.id}/approve`, {}, VW)).s, 403);
assert.equal((await call("POST", `/v1/exceptions/${ex.id}/approve`, {}, FR)).s, 200); assert.ok((await call("GET", "/v1/outbox", null, A)).j.some(m => m.journey === "prospect" && m.status === "approved"));
// inbox, calls, signals
assert.equal((await call("GET", "/v1/inbox/status", null, VW)).j.connected, false);
assert.equal((await call("POST", "/v1/inbox/items", { kind: "task", donor: "nobody", title: "x", source: "email" }, FR)).s, 400, "unknown donor is not kept");
r = await call("POST", "/v1/inbox/items", { kind: "task", donor: idB, title: "Send giving summary", source: "email", quote: "Could you send me the summary by Friday?", priority: "high", due: Date.now() + 86400000 }, FR); assert.equal(r.s, 201); assert.equal(r.j.source, "email");
assert.equal((await call("POST", "/v1/inbox/items", { kind: "task", donor: idB, title: "x", source: "email" }, VW)).s, 403);
assert.equal((await call("POST", "/v1/inbox/items", { kind: "lead", donor: idB, type: "monthly", quote: "How do I give monthly?", source: "call" }, FR)).s, 201);
assert.equal((await call("POST", "/v1/calls", { donor: idB, sentiment: "negative", quote: "I was charged twice", leads: ["monthly"] }, FR)).s, 201); assert.equal((await call("POST", "/v1/calls", { donor: idB, sentiment: "great" }, FR)).s, 400);
r = await call("GET", "/v1/calls", null, FR); assert.equal(r.j.calls.length, 1); assert.equal(r.j.trend[0].avg, -1); assert.ok(!JSON.stringify(r.j).includes("transcript"));
assert.equal((await call("POST", `/v1/donors/${idB}/signal`, { type: "stop", quote: "please stop emailing me" }, VW)).s, 403); assert.equal((await call("POST", `/v1/donors/${idB}/signal`, { type: "bogus" }, FR)).s, 400);
r = await call("POST", `/v1/donors/${idB}/signal`, { type: "stop", quote: "please stop emailing me" }, FR); assert.equal(r.s, 200); assert.ok(r.j.pausedUntil > Date.now());
r = await call("GET", `/v1/donors/${idB}`, null, FR); assert.equal(r.j.consentLog.at(-1).on, false); assert.match(r.j.consentLog.at(-1).why, /confirmed by staff/);
assert.equal((await call("POST", `/v1/donors/${idB}/clear-pause`, {}, FR)).s, 200);
assert.equal((await call("DELETE", "/v1/inbox", null, FR)).s, 403, "only admin erases inbox data"); r = await call("DELETE", "/v1/inbox", null, A); assert.ok(r.j.erased >= 1); assert.equal((await call("GET", "/v1/calls", null, A)).j.calls.length, 0);
// role x endpoint matrix: the server must return 403 exactly when the role lacks the permission (the page hides things, the server enforces)
const ROLE_TOKEN = { admin: A, fundraiser: FR, coordinator: CO, viewer: VW };
const M = [["GET", "/v1/donors", "view"], ["GET", "/v1/donors/ID", "view"], ["POST", "/v1/donors/ID/notes", "notes", { text: "t" }], ["POST", "/v1/donors/ID/consent", "consent", { on: true, why: "x" }], ["POST", "/v1/donors/ID/gifts", "gift", { amount: 1 }], ["DELETE", "/v1/donors/ID", "erase"],
 ["GET", "/v1/tasks", "view"], ["POST", "/v1/tasks", "tasks", { donor: "ID", title: "m" }], ["GET", "/v1/actions", "approve"], ["GET", "/v1/outbox", "approve"], ["GET", "/v1/audit", "audit"], ["GET", "/v1/stats", "view"], ["POST", "/v1/jobs/nightly", "settings", {}],
 ["GET", "/v1/autopilot", "approve"], ["POST", "/v1/autopilot/policy", "settings", { kill: false }], ["GET", "/v1/exceptions", "approve"], ["POST", "/v1/exceptions/nope/approve", "approve", {}], ["GET", "/v1/prospects", "approve"], ["POST", "/v1/prospects", "import", { rows: [] }], ["POST", "/v1/prospects/draft", "edit", { id: "nope" }], ["POST", "/v1/prospects/pnope/dnc", "edit", {}],
 ["GET", "/v1/inbox/status", "view"], ["POST", "/v1/inbox/items", "tasks", { kind: "task", donor: "ID", title: "m", source: "email" }], ["GET", "/v1/calls", "pii"], ["POST", "/v1/calls", "edit", { donor: "ID", sentiment: "neutral" }], ["POST", "/v1/donors/ID/signal", "consent", { type: "gentle", quote: "q" }], ["POST", "/v1/donors/ID/clear-pause", "consent", {}], ["DELETE", "/v1/inbox", "erase"]];
r = await call("POST", "/v1/gifts", { email: "m@example.org", amount: 5, kind: "one-time", pet: "Kiki", consentEmail: true }); const idM = r.j.donor;
for (const [role0, tok] of Object.entries(ROLE_TOKEN)) for (const [m, path, perm, b] of M) { if (role0 === "admin" && (m === "DELETE")) continue; r = await call(m, path.replace("ID", idM), b, tok); const allowed = FG.can(role0, perm); assert.equal(r.s === 403, !allowed, `${role0} ${m} ${path} needs ${perm}, got ${r.s}`); assert.notEqual(r.s, 401); }
// least privilege on data: contact details and money only for roles that have them
r = await call("GET", "/v1/donors", null, CO); assert.ok(r.j.length >= 1 && r.j.every(x => x.email === undefined && x.total === undefined && x.segment === undefined), "coordinator sees names only");
r = await call("GET", "/v1/donors", null, VW); assert.ok(r.j.every(x => x.email === undefined && x.total !== undefined), "viewer sees money, no contact details");
r = await call("GET", `/v1/donors/${idM}`, null, VW); assert.equal(r.j.notes, undefined); assert.equal(r.j.email, undefined); r = await call("GET", `/v1/donors/${idM}`, null, CO); assert.equal(r.j.gifts, undefined); assert.ok(Array.isArray(r.j.notes));
// ---- optional LLM layer: off by default, no network when off, no personal data in prompts, hard budget, fallback, audit, admin-only
const { setLlmClient } = await import("./server.mjs"); const calls = []; let netHits = 0; const realFetch = globalThis.fetch; globalThis.fetch = (u, o) => { if (/anthropic\.com/.test(String(u))) netHits++; return realFetch(u, o); };
let mode = "ok"; setLlmClient({ messages: { create: async req => { calls.push(req); if (mode === "fail") throw new Error("boom"); const sum = /Source:/.test(req.messages[0].content); return { stop_reason: "end_turn", usage: { input_tokens: 400, output_tokens: 150 }, content: [{ type: "text", text: JSON.stringify(sum ? { summary: "Short.", sentiment: "negative", sentiment_quotes: ["I am unhappy"], tasks: [{ title: "Call back [PERSON_1]", who: "", due_phrase: "tomorrow", quote: "call me", priority: "high" }], signals: [{ type: "complaint", quote: "I am unhappy" }, { type: "bogus", quote: "x" }], leads: [] } : { subject: "Thank you, Zed", body: "Hi Zed, thank you." }) }] }; } } });
await call("POST", "/v1/gifts", { email: "zed.person@example.org", amount: 40, kind: "one-time", pet: "Kiki", consentEmail: true }); r = await call("GET", "/v1/donors", null, A); const zed = r.j.find(x => x.email === "zed.person@example.org"); r = await call("PUT", "/x"); 
r = await call("GET", "/v1/llm", null, FR); assert.equal(r.s, 403, "settings are admin only"); r = await call("GET", "/v1/llm", null, A); assert.equal(r.j.enabled, false, "default off"); assert.equal(r.j.model, "claude-haiku-5-5");
r = await call("POST", "/v1/llm/draft", { donor: zed.id, kind: "thanks" }, FR); assert.equal(r.s, 409); assert.ok(r.j.fallback.body.length > 20, "template fallback when off");
r = await call("POST", "/v1/llm/summarize", { text: "Please call me tomorrow", kind: "call" }, FR); assert.equal(r.s, 409); assert.equal(calls.length, 0, "off means no model call"); assert.equal(netHits, 0, "off means no network call");
assert.equal((await call("POST", "/v1/llm/settings", { enabled: true }, A)).s, 400, "consent notice must be acknowledged"); assert.equal((await call("POST", "/v1/llm/settings", { enabled: true, acknowledged: true }, FR)).s, 403);
assert.equal((await call("POST", "/v1/llm/settings", { enabled: true, acknowledged: true, perCallTokens: 99999999, monthlyTokens: 1 }, A)).s, 200); r = await call("GET", "/v1/llm", null, A); assert.equal(r.j.caps.perCallTokens, 20000, "clamped"); assert.equal(r.j.caps.monthlyTokens, 10000, "clamped");
// draft: facts are bucketed, no email, no full name, no amounts
await call("POST", "/v1/llm/settings", { perCallTokens: 4000, monthlyTokens: 500000 }, A); r = await call("POST", "/v1/llm/draft", { donor: zed.id, kind: "appeal", campaign: "Winter vet fund" }, FR); assert.equal(r.j.source, "llm"); assert.equal(calls.length, 1);
const sent = JSON.stringify(calls[0]); assert.ok(!/zed\.person|@example|\$40|\b40\b/.test(sent), "no email or amounts in the prompt"); assert.equal(calls[0].model, "claude-haiku-5-5"); assert.ok(calls[0].output_config.format.schema); assert.equal(calls[0].temperature, undefined); assert.equal(calls[0].thinking, undefined);
assert.equal((await call("POST", "/v1/llm/draft", { donor: zed.id, kind: "thanks" }, VW)).s, 403, "viewer cannot draft");
// summarize: pasted text is redacted before it reaches the model; unknown signal types are dropped
r = await call("POST", "/v1/llm/summarize", { kind: "call", text: "Zed Person here, zed.person@example.org, phone +1 555 123 4567. I am unhappy. Please call me tomorrow." }, FR); assert.equal(r.j.source, "llm"); const s2 = calls[calls.length - 1].messages[0].content; assert.ok(!/zed\.person|555 123/.test(s2) && /\[EMAIL\]/.test(s2) && /\[PHONE\]/.test(s2), "redacted before sending"); assert.deepEqual(r.j.result.signals.map(x => x.type), ["complaint"]); assert.ok(r.j.redactions.email >= 1);
// usage meter, audit without content, fallback on failure, hard budget stop
r = await call("GET", "/v1/llm", null, A); assert.equal(r.j.usage.calls, 2); assert.equal(r.j.usage.inTok, 800); assert.ok(r.j.costUSD > 0);
mode = "fail"; r = await call("POST", "/v1/llm/draft", { donor: zed.id, kind: "thanks" }, FR); assert.equal(r.s, 200); assert.equal(r.j.source, "template"); assert.ok(r.j.fallback.body); mode = "ok";
await call("POST", "/v1/llm/settings", { monthlyTokens: 10000, perCallTokens: 4000 }, A); const db0 = (await call("GET", "/v1/llm", null, A)).j; const nCalls = calls.length; let hit = 0; for (let i = 0; i < 20; i++) { r = await call("POST", "/v1/llm/draft", { donor: zed.id, kind: "thanks" }, FR); if (r.j.source === "template") hit++; } assert.ok(hit >= 1 && (await call("GET", "/v1/llm", null, A)).j.usage.blocked >= 1, "budget hard stop"); assert.ok((await call("GET", "/v1/llm", null, A)).j.usage.inTok + (await call("GET", "/v1/llm", null, A)).j.usage.outTok <= 10000 + 400 + 150, "stays within the monthly cap");
r = await call("GET", "/v1/audit", null, A); assert.ok(r.j.some(a => a.action === "llm-draft") && r.j.some(a => a.action === "llm-summarize") && r.j.some(a => a.action === "llm-settings")); assert.ok(!JSON.stringify(r.j).includes("zed.person"), "audit holds no content");
await call("POST", "/v1/llm/settings", { enabled: false }, A); const before = calls.length; r = await call("POST", "/v1/llm/draft", { donor: zed.id, kind: "thanks" }, FR); assert.equal(r.s, 409); assert.equal(calls.length, before, "turning it off stops calls at once"); assert.equal(netHits, 0, "the fake client never touched the network");
globalThis.fetch = realFetch; setLlmClient(null);
r = await call("POST", manage, { action: "erase" }); assert.equal(r.s, 200); assert.equal((await call("GET", "/v1/donors", null, A)).j.length, 3);
assert.ok(!fs.readFileSync(process.env.FG_DATA, "utf8").includes("a@example.org"), "email erased from store");
console.log("server tests passed"); srv.close(); fs.unlinkSync(process.env.FG_DATA);
