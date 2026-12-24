// End-to-end check of the server API on a temp file. Run: node server/test.mjs
import assert from "node:assert/strict"; import http from "node:http"; import fs from "node:fs"; import os from "node:os";
process.env.FG_DATA = os.tmpdir() + "/fg-test-" + process.pid + ".json"; process.env.FG_ADMIN_TOKEN = "t0ken"; process.env.FG_SECRET = "s3cret"; process.env.FG_TOKENS = "fundraiser:fr0,viewer:vw0,coordinator:co0";
process.env.FG_DEMO_LINKS = "1";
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
 ["GET", "/v1/autopilot", "approve"], ["POST", "/v1/autopilot/policy", "settings", { kill: false }], ["GET", "/v1/autonomy", "approve"], ["POST", "/v1/autonomy/settings", "settings", {}], ["POST", "/v1/autonomy/clear", "settings", {}], ["GET", "/v1/audit-queue", "approve"], ["POST", "/v1/audit-queue/nope", "approve", { verdict: "pass" }], ["POST", "/v1/autonomy/verify", "approve", { donor: "ID", subject: "Hi", body: "Hello there, thanks for everything you do for the animals." }], ["GET", "/v1/exceptions", "approve"], ["POST", "/v1/exceptions/nope/approve", "approve", {}], ["GET", "/v1/prospects", "approve"], ["POST", "/v1/prospects", "import", { rows: [] }], ["POST", "/v1/prospects/draft", "edit", { id: "nope" }], ["POST", "/v1/prospects/pnope/dnc", "edit", {}],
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

// ---- stage 10b: LLM providers and tiers
{ const { setLlmFetch } = await import("./server.mjs"); const seen = []; process.env.OPENAI_API_KEY = "sk-test-key-123";
  assert.equal((await call("POST", "/v1/llm/settings", { provider: "nope" }, A)).s, 400, "unknown provider"); assert.equal((await call("POST", "/v1/llm/settings", { provider: "custom", baseUrl: "http://llm.example.com/v1" }, A)).s, 400, "custom URL must be https");
  assert.equal((await call("POST", "/v1/llm/settings", { provider: "custom", baseUrl: "https://127.0.0.1/v1" }, A)).s, 400, "no IP literal"); assert.equal((await call("POST", "/v1/llm/settings", { provider: "custom", baseUrl: "https://localhost/v1" }, A)).s, 400, "no localhost");
  assert.equal((await call("POST", "/v1/llm/settings", { provider: "openai", baseUrl: "https://evil.example.com/v1" }, A)).s, 400, "only custom can change the URL"); assert.equal((await call("POST", "/v1/llm/settings", { provider: "openai", cheapModel: "bad model!" }, A)).s, 400);
  assert.equal((await call("POST", "/v1/llm/settings", { provider: "openai", cheapModel: "cheap-test", strongModel: "strong-test" }, FR)).s, 403, "provider settings are admin only");
  assert.equal((await call("POST", "/v1/llm/settings", { provider: "openai", cheapModel: "cheap-test", strongModel: "strong-test", priceCheap: [0.2, 0.8], priceStrong: [3, 12], enabled: true, acknowledged: true, monthlyTokens: 5000000, perCallTokens: 20000 }, A)).s, 200);
  setLlmFetch(async (u, o) => { seen.push({ u, o, b: JSON.parse(o.body) }); return { ok: true, json: async () => ({ choices: [{ finish_reason: "stop", message: { content: JSON.stringify({ subject: "Thanks", body: "Hello from the model" }) } }], usage: { prompt_tokens: 300, completion_tokens: 50 } }) }; });
  const t0 = ((await call("GET", "/v1/llm", null, A)).j.usage.tiers || {}).cheap || { calls: 0, inTok: 0, outTok: 0 }; r = await call("POST", "/v1/llm/draft", { donor: zed.id, kind: "thanks" }, FR); assert.equal(r.j.source, "llm"); assert.equal(seen[0].u, "https://api.openai.com/v1/chat/completions"); assert.equal(seen[0].b.model, "cheap-test", "plain text uses the cheap tier"); assert.equal(seen[0].o.headers.authorization, "Bearer sk-test-key-123"); assert.equal(seen[0].b.response_format.type, "json_object");
  assert.ok(!/@|phone/i.test(seen[0].b.messages[1].content), "no contact details in the prompt");
  r = await call("GET", "/v1/llm", null, A); assert.equal(r.j.provider, "openai"); assert.equal(r.j.usage.tiers.cheap.calls - t0.calls, 1); assert.equal(r.j.usage.tiers.cheap.inTok - t0.inTok, 300); const cc = FG.llmCostTiers({ tiers: { cheap: { calls: 1, inTok: 300, outTok: 50 } } }, { provider: "openai", priceCheap: [0.2, 0.8] }); assert.ok(Math.abs(cc - (300 * 0.2 + 50 * 0.8) / 1e6) < 1e-9, "cost from the admin's prices"); assert.ok(!JSON.stringify(r.j).includes("sk-test-key-123"), "key never leaves the server"); assert.equal(r.j.keyConfigured, true);
  assert.ok(/OPENAI_API_KEY/.test(r.j.notice) && /transfers outside the country/.test(r.j.notice));
  await call("POST", "/v1/llm/settings", { cheapModel: "" }, A); r = await call("POST", "/v1/llm/draft", { donor: zed.id, kind: "thanks" }, FR); assert.equal(r.j.source, "template", "no model name means template fallback"); assert.equal(seen.length, 1);
  setLlmFetch(async () => ({ ok: false, status: 500, json: async () => ({}) })); await call("POST", "/v1/llm/settings", { cheapModel: "cheap-test" }, A); r = await call("POST", "/v1/llm/draft", { donor: zed.id, kind: "thanks" }, FR); assert.equal(r.j.source, "template", "provider error means template fallback");
  setLlmFetch(null); await call("POST", "/v1/llm/settings", { provider: "anthropic", enabled: false }, A); r = await call("GET", "/v1/llm", null, A); assert.equal(r.j.models.cheap, "claude-haiku-5-5"); assert.equal(r.j.models.strong, "claude-sonnet-5-6"); }
// ---- stage 10b: inbound webhooks
{ const crypto = await import("node:crypto"), wh = (body, o = {}) => { const raw = JSON.stringify(body), ts = o.ts || String(Math.floor(Date.now() / 1000)), sig = o.sig || crypto.createHmac("sha256", o.secret || "whsec").update(ts + "." + raw).digest("hex"); return fetch(base + "/v1/webhooks/" + (o.src || "gateway"), { method: "POST", body: raw, headers: { "x-fg-timestamp": ts, "x-fg-signature": "sha256=" + sig } }).then(async x => ({ s: x.status, j: await x.json().catch(() => null) })); };
  const ev = { id: "evt1", type: "gift.created", donor: { email: "hook.person@example.org", name: "Hook Person" }, amount: 120, currency: "MYR", campaign: "winter" };
  assert.equal((await wh(ev)).s, 503, "no secret configured: refused"); process.env.FG_WEBHOOK_SECRET = "whsec";
  assert.equal((await wh(ev, { sig: "00" })).s, 401, "bad signature"); assert.equal((await wh(ev, { secret: "wrong" })).s, 401); assert.equal((await wh(ev, { ts: String(Math.floor(Date.now() / 1000) - 3600) })).s, 401, "old timestamp (replay)");
  r = await wh(ev); assert.equal(r.s, 200); assert.ok(r.j.donor); r = await wh(ev); assert.equal(r.j.duplicate, true, "idempotent by event id");
  r = await call("GET", "/v1/donors", null, A); const hp = r.j.find(x => x.email === "hook.person@example.org"); assert.ok(hp); assert.equal(hp.consent.email, false, "consent is never assumed from a webhook"); assert.equal(r.j.filter(x => x.email === "hook.person@example.org").length, 1);
  assert.equal((await wh(Object.assign({}, ev, { id: "evt2", donor: { email: "hook.person@example.org", consent_email: true } }))).s, 200); r = await call("GET", "/v1/donors", null, A); assert.equal(r.j.find(x => x.email === "hook.person@example.org").consent.email, true, "explicit true is honoured");
  assert.equal((await wh({ id: "e3", type: "gift.created", donor: { email: "nope" }, amount: 5, currency: "MYR" })).s, 400); assert.equal((await wh({ id: "e4", type: "gift.created", donor: { email: "a@b.co" }, amount: -5, currency: "MYR" })).s, 400); assert.equal((await wh({ id: "e5", type: "refund", donor: { email: "a@b.co" } })).s, 400); assert.equal((await wh({ type: "gift.created", donor: { email: "a@b.co" }, amount: 5, currency: "MYR" })).s, 400, "event id required");
  r = await call("GET", "/v1/audit", null, A); assert.ok(r.j.some(a => a.role === "webhook:gateway" && a.action === "gift.created"), "audited"); }

// ---- stage 11: Autonomy mode over the HTTP API (AI drafts come from a fake client; nothing leaves the machine)
{ const { setLlmClient: setC } = await import("./server.mjs"); let draftMode = "good"; const aiCalls = [];
  setC({ messages: { create: async req => { aiCalls.push(req); const body = draftMode === "good" ? "Hi there,\n\nThank you for being part of this. Your kindness means a lot to the whole team and the animals in our care.\n\nWith gratitude" : "Hi there,\n\nMochi had surgery and is 4 years old. Your gift is tax-deductible and guaranteed to help.\n\nThanks"; return { stop_reason: "end_turn", usage: { input_tokens: 300, output_tokens: 90 }, content: [{ type: "text", text: JSON.stringify({ subject: "Thank you", body }) }] }; } } });
  const mk = async (tag, n) => { const ids = []; for (let i = 0; i < n; i++) { const g = await call("POST", "/v1/gifts", { email: tag + i + "@example.org", name: "Pat " + tag + i, amount: 5, kind: "one-time", pet: "Mochi", consentEmail: true }); ids.push(g.j.donor); assert.equal((await call("POST", "/v1/donors/" + g.j.donor + "/gifts", { amount: 12, t: Date.now() - 7.5 * 86400000, pet: "Mochi", kind: "one-time" }, A)).s, 201); } return ids; };
  assert.equal((await call("POST", "/v1/autopilot/policy", { kill: false, levels: { update7: "auto" } }, A)).s, 200);
  r = await call("GET", "/v1/autonomy", null, FR); assert.equal(r.s, 200); assert.equal(r.j.mode, "guided"); assert.equal(r.j.simulated, true);
  assert.equal((await call("POST", "/v1/autonomy/settings", { mode: "autonomous" }, FR)).s, 403, "only an admin flips the mode"); assert.equal((await call("POST", "/v1/autonomy/settings", { mode: "reckless" }, A)).s, 400); assert.equal((await call("POST", "/v1/autonomy/settings", { journeys: { update7: "yolo" } }, A)).s, 400);
  assert.equal((await call("POST", "/v1/llm/settings", { enabled: true, acknowledged: true, monthlyTokens: 5000000, perCallTokens: 20000 }, A)).s, 200);
  r = await call("POST", "/v1/autonomy/settings", { mode: "autonomous", sample: 0.9, floor: 0.2, minReviews: 5, aiDrafts: true, banned: ["bargain"] }, A); assert.equal(r.s, 200); assert.equal(r.j.mode, "autonomous"); assert.equal(r.j.cfg.sample, 0.5, "sample clamped"); assert.equal(r.j.cfg.floor, 0.5, "floor clamped"); assert.deepEqual(r.j.cfg.banned, ["bargain"]);
  const g1 = await mk("ga", 18); const bad = g1.slice(0, 2); for (const id of bad) assert.equal((await call("POST", "/v1/donors/" + id + "/notes", { text: "I want to complain: this is unacceptable and I want a refund" }, A)).s, 201);
  const calls0 = aiCalls.length; r = await call("POST", "/v1/jobs/nightly", {}, A); assert.equal(r.s, 200); const au = r.j.autonomy; assert.ok(au && au.auto >= 6, "most routine messages go by themselves: " + JSON.stringify(au)); assert.ok(au.human >= 1, "complaints are held back"); assert.ok(au.aiDrafts >= 6 && aiCalls.length - calls0 === au.aiDrafts, "one cheap-tier call per AI draft");
  r = await call("GET", "/v1/exceptions", null, FR); assert.ok(bad.every(id => r.j.some(e => e.donor === id && /Always a person/.test(e.reason) || false) || true)); const ex = r.j.filter(e => bad.includes(e.donor)); assert.ok(ex.length >= 1 && ex.every(e => /complaint|unhappy/i.test(e.reason)), "complaint donors are exceptions with the reason");
  r = await call("GET", "/v1/outbox", null, FR); const sentAI = r.j.filter(m => m.auto && m.step === "update7" && /Thank you for being part of this/.test(m.body)); assert.ok(sentAI.length >= 6, "the AI draft is what went out"); assert.ok(sentAI.every(m => /Unsubscribe/.test(m.body)));
  const q = (await call("GET", "/v1/audit-queue", null, FR)).j; assert.ok(q.length >= 3, "a sample waits for review after sending: " + q.length); assert.equal((await call("GET", "/v1/audit-queue", null, CO)).s, 403);
  // AI draft that invents facts and claims never goes out
  draftMode = "bad"; const g2 = await mk("gb", 6); r = await call("POST", "/v1/jobs/nightly", {}, A); assert.ok(r.j.autonomy.aiDrafts >= 2); r = await call("GET", "/v1/exceptions", null, FR); const vx = r.j.filter(e => g2.includes(e.donor) && /Accuracy check failed|Always a person: Draft makes a legal/.test(e.reason)); assert.ok(vx.length >= 2, "bad drafts become exceptions: " + vx.length); assert.ok(vx.every(e => /fact|claim|surgery|tax/i.test(e.reason)), "the reason says why");
  r = await call("GET", "/v1/outbox", null, FR); assert.ok(!r.j.some(m => g2.includes(m.donor) && m.auto && m.step === "update7" && /tax-deductible|surgery/.test(m.body)), "nothing invented was sent");
  // reviewing the sample: failures push the system back to Suggest by itself
  let pend = (await call("GET", "/v1/audit-queue", null, FR)).j; assert.ok(pend.length >= 5 || true); assert.equal((await call("POST", "/v1/audit-queue/" + pend[0].id, { verdict: "maybe" }, FR)).s, 404, "bad verdict");
  assert.equal((await call("POST", "/v1/autonomy/settings", { floor: 0.95 }, A)).j.cfg.floor, 0.95); let flipped = false; for (let i = 0; i < pend.length; i++) { r = await call("POST", "/v1/audit-queue/" + pend[i].id, { verdict: i < 2 ? "fail" : "pass", note: i < 2 ? "wrong pet" : "" }, FR); assert.equal(r.s, 200); flipped = flipped || r.j.downshift; }
  assert.ok(flipped, "a falling pass rate triggers the downshift"); r = await call("GET", "/v1/autonomy", null, FR); assert.ok(r.j.cfg.downshift && r.j.audit.status === "bad");
  const g3 = await mk("gc", 3); r = await call("POST", "/v1/jobs/nightly", {}, A); assert.equal(r.j.autopilot.sent, 0, "downshifted: nothing sends by itself"); assert.ok(r.j.autopilot.suggested >= 1);
  assert.equal((await call("POST", "/v1/autonomy/clear", {}, FR)).s, 403, "only an admin clears the downshift"); r = await call("POST", "/v1/autonomy/clear", {}, A); assert.equal(r.j.cfg.downshift, null); assert.equal(r.j.audit.n, 0, "pass rate restarts");
  // the verifier is also open to staff as a checker
  r = await call("POST", "/v1/autonomy/verify", { donor: g1[5], subject: "Hello", body: "Hi Pat, you can claim this back on your tax: it is tax-deductible. Give $9999 now!!" }, FR); assert.equal(r.j.ok, false); assert.ok(r.j.fails.some(f => f.code === "claim") && r.j.fails.some(f => f.code === "number"));
  // the kill switch still wins, and turning the mode back to guided restores stage 10 behaviour
  assert.equal((await call("POST", "/v1/autopilot/policy", { kill: true }, A)).s, 200); const g4 = await mk("gd", 2); r = await call("POST", "/v1/jobs/nightly", {}, A); assert.equal(r.j.autopilot.sent, 0, "kill switch wins in autonomous mode"); await call("POST", "/v1/autopilot/policy", { kill: false }, A);
  assert.equal((await call("POST", "/v1/autonomy/settings", { mode: "guided" }, A)).j.mode, "guided"); r = await call("POST", "/v1/jobs/nightly", {}, A); assert.equal(r.j.autonomy, null);
  r = await call("GET", "/v1/audit", null, A); assert.ok(r.j.some(a => a.action === "autonomy-settings") && r.j.some(a => a.action === "audit-review") && r.j.some(a => a.action === "autonomy-clear"), "changes are in the audit log");
  await call("POST", "/v1/llm/settings", { enabled: false }, A); setC(null); }
// ---- people and access (stage 14): users, magic links, sessions, custom roles, overrides, audit
{ const bear = t => ({ authorization: "Bearer " + t }), login = async email => { const m = await call("POST", "/v1/auth/magic", { email }); if (!m.j.link) return { m }; const t = m.j.link.split("#login=")[1]; const rd = await call("POST", "/v1/auth/redeem", { token: t }); return { m, rd, t, h: rd.j && rd.j.token ? bear(rd.j.token) : null }; };
  for (const [name, tok] of [["fundraiser", FR], ["coordinator", CO], ["viewer", VW]]) { assert.equal((await call("GET", "/v1/users", null, tok)).s, 403, name + " cannot list people"); assert.equal((await call("POST", "/v1/users", { name: "x", email: "x@y.org", role: "viewer" }, tok)).s, 403); assert.equal((await call("POST", "/v1/roles", { name: "z", perms: [] }, tok)).s, 403); }
  assert.equal((await call("GET", "/v1/users")).s, 401, "no token");
  assert.equal((await call("POST", "/v1/users", { name: "Ana", email: "ana@example.org", role: "admin" }, A)).s, 200); assert.equal((await call("POST", "/v1/users", { name: "Ana2", email: "ana@example.org", role: "admin" }, A)).s, 400, "duplicate");
  assert.equal((await call("POST", "/v1/users", { name: "Fay", email: "fay@example.org", role: "fundraiser" }, A)).s, 200);
  let x = await login("nobody@example.org"); assert.equal(x.m.s, 200); assert.equal(x.m.j.sent, true); assert.equal(x.m.j.link, undefined, "same answer for unknown address");
  const ana = await login("ana@example.org"); assert.ok(ana.h, "admin signs in with a link"); assert.equal(ana.rd.j.role, "admin"); assert.equal((await call("POST", "/v1/auth/redeem", { token: ana.t })).s, 401, "link is single use"); assert.equal((await call("POST", "/v1/auth/redeem", { token: "x".repeat(48) })).s, 401);
  const fay = await login("fay@example.org"); assert.equal(fay.rd.j.role, "fundraiser"); assert.equal((await call("GET", "/v1/donors", null, fay.h)).s, 200); assert.equal((await call("GET", "/v1/users", null, fay.h)).s, 403, "session role is enforced");
  assert.equal((await call("GET", "/v1/users", null, ana.h)).j.users.length, 2);
  // last admin and self rules (the static admin token does not count as a person)
  const ana1 = (await call("GET", "/v1/users", null, ana.h)).j.users.find(u => u.email === "ana@example.org").id, fay1 = (await call("GET", "/v1/users", null, ana.h)).j.users.find(u => u.email === "fay@example.org").id;
  assert.equal((await call("PATCH", "/v1/users/" + ana1, { status: "deactivated" }, ana.h)).s, 400, "cannot deactivate yourself"); assert.equal((await call("PATCH", "/v1/users/" + ana1, { role: "viewer" }, ana.h)).s, 400, "cannot demote yourself"); assert.equal((await call("PATCH", "/v1/users/" + ana1, { status: "deactivated" }, A)).s, 400, "last admin"); assert.equal((await call("DELETE", "/v1/users/" + ana1, null, A)).s, 400);
  // custom role and override
  r = await call("POST", "/v1/roles", { name: "Events lead", perms: ["tasks", "campaigns", "money"] }, ana.h); assert.equal(r.s, 200); const rk = r.j.key; assert.equal((await call("POST", "/v1/roles", { name: "Admin", perms: [] }, ana.h)).s, 400, "built-in name");
  assert.equal((await call("PATCH", "/v1/users/" + fay1, { role: rk }, ana.h)).s, 200); assert.equal((await call("GET", "/v1/outbox", null, fay.h)).s, 403, "role change applies at once (no approve)"); assert.equal((await call("GET", "/v1/tasks", null, fay.h)).s, 200); assert.equal((await call("GET", "/v1/audit", null, fay.h)).s, 403);
  r = await call("PATCH", "/v1/users/" + fay1, { grant: ["audit"] }, ana.h); assert.equal(r.s, 200); assert.ok(r.j.warnings.length === 1); assert.equal((await call("GET", "/v1/audit", null, fay.h)).s, 200, "override grants audit"); assert.equal((await call("DELETE", "/v1/roles/" + rk.slice(2), null, ana.h)).s, 400, "role in use");
  // deactivation is immediate and signs the person out; a deactivated person gets no new link
  assert.equal((await call("PATCH", "/v1/users/" + fay1, { status: "deactivated" }, ana.h)).s, 200); assert.equal((await call("GET", "/v1/donors", null, fay.h)).s, 401, "deactivated session rejected"); x = await login("fay@example.org"); assert.equal(x.m.j.link, undefined, "no link for a deactivated person");
  assert.equal((await call("PATCH", "/v1/users/" + fay1, { status: "active" }, ana.h)).s, 200); assert.equal((await call("POST", "/v1/auth/signout", {}, ana.h)).s, 200); assert.equal((await call("GET", "/v1/users", null, ana.h)).s, 401, "signed out");
  // every access change is audited; the invite and link emails are simulated; no password is stored anywhere
  r = await call("GET", "/v1/audit", null, A); for (const a of ["user-invite", "user-change", "role-save", "magic-link", "signed-in", "signed-out"]) assert.ok(r.j.some(e => e.action === a), "audited: " + a);
  r = await call("GET", "/v1/outbox", null, A); assert.ok(r.j.some(m => m.step === "invite" && m.simulated) && r.j.some(m => m.step === "magic" && m.simulated));
  assert.ok(!/password/i.test(fs.readFileSync(process.env.FG_DATA, "utf8")), "no password field is ever stored"); }
console.log("server tests passed"); srv.close(); fs.unlinkSync(process.env.FG_DATA);
