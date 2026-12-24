// Optional LLM layer (server side only). OFF by default. API keys come from environment variables and are never sent to a browser.
// Providers: Anthropic (official SDK, loaded only when needed: npm install @anthropic-ai/sdk) or any OpenAI-compatible endpoint (OpenAI, DeepSeek, or a custom https URL) over plain fetch.
// Two tiers: "cheap" for plain text (drafts, summaries) and "strong" for analysis (report narrative). The admin chooses the model names; the keys stay in ANTHROPIC_API_KEY / OPENAI_API_KEY / DEEPSEEK_API_KEY / CUSTOM_LLM_API_KEY.
import FG from "../fg-core.js";
let testClient = null, testFetch = null; export const setLlmClient = c => { testClient = c; }; export const setLlmFetch = f => { testFetch = f; };
async function anthropicClient() { if (testClient) return testClient; if (!process.env.ANTHROPIC_API_KEY) return null; try { const m = await import("@anthropic-ai/sdk"); const A = m.default || m.Anthropic; return new A({ apiKey: process.env.ANTHROPIC_API_KEY, maxRetries: 1, timeout: 30000 }); } catch (e) { return null; } }
export const cfgOf = db => Object.assign({}, FG.LLM.DEFAULTS, { provider: "anthropic" }, db.llm || {});
export const keyConfigured = cfg => { const p = FG.llmProviderOf(cfg || {}); return !!(p.kind === "anthropic" ? (testClient || process.env[p.env]) : (testFetch || process.env[p.env])); };
const fail = (m, code) => Object.assign(new Error(m), { code });
// One model call. Budget is checked BEFORE (worst case reserved) and actual usage recorded AFTER. Throws on anything unusable; callers fall back to templates or the rules reader.
export async function callModel(db, now, { system, user, schema, task }) {
  const cfg = cfgOf(db); if (!cfg.enabled || !cfg.ack) throw fail("LLM layer is off", "off");
  const tier = FG.TASK_TIER[task] || "cheap", P = FG.llmProviderOf(cfg), model = P[tier]; if (!model) throw fail("No " + tier + " model name is set for " + P.label, "nomodel");
  const est = { inTok: FG.estTokens(system) + FG.estTokens(user), maxOut: cfg.maxOut }; db.llmUsage = FG.llmUsage(db.llmUsage, now); const chk = FG.llmCheck(db.llmUsage, cfg, est, now);
  if (!chk.ok) { db.llmUsage.blocked++; throw fail(chk.reason, "budget"); }
  let text, inTok, outTok, done;
  if (P.kind === "anthropic") {
    const c = await anthropicClient(); if (!c) throw fail("No API key or SDK available", "nokey"); let r;
    try { r = await c.messages.create({ model, max_tokens: cfg.maxOut, system, messages: [{ role: "user", content: user }], output_config: { effort: tier === "strong" ? "medium" : "low", format: { type: "json_schema", schema } } }); } catch (e) { db.llmUsage.failed++; throw fail("Model call failed: " + String(e.message || e).slice(0, 120), "fail"); }
    const t = (r.content || []).find(b => b.type === "text"); text = t ? t.text : ""; inTok = (r.usage || {}).input_tokens || est.inTok; outTok = (r.usage || {}).output_tokens || 0; done = r.stop_reason === "end_turn"; if (!done) text = "";
  } else {
    const key = process.env[P.env], f = testFetch || globalThis.fetch; if (!key && !testFetch) throw fail("No API key in " + P.env, "nokey"); if (!P.base || !FG.hostOk(P.base)) throw fail("The provider URL is not usable", "fail");
    let r; try { const res = await f(P.base + "/chat/completions", { method: "POST", headers: { "content-type": "application/json", authorization: "Bearer " + key }, signal: AbortSignal.timeout(30000), redirect: "error",
      body: JSON.stringify({ model, max_tokens: cfg.maxOut, messages: [{ role: "system", content: system + "\nReply with one JSON object only, matching this JSON Schema: " + JSON.stringify(schema) }, { role: "user", content: user }], response_format: { type: "json_object" } }) }); if (!res.ok) throw new Error("HTTP " + res.status); r = await res.json(); }
    catch (e) { db.llmUsage.failed++; throw fail("Model call failed: " + String(e.message || e).slice(0, 120), "fail"); }
    const ch = (r.choices || [])[0] || {}; text = ch.finish_reason === "stop" ? ((ch.message || {}).content || "") : ""; inTok = (r.usage || {}).prompt_tokens || est.inTok; outTok = (r.usage || {}).completion_tokens || 0; done = ch.finish_reason === "stop";
  }
  db.llmUsage.inTok += inTok; db.llmUsage.outTok += outTok; db.llmUsage.calls++; FG.llmTierUsage(db.llmUsage, tier, inTok, outTok);
  if (!done) { db.llmUsage.failed++; throw fail("Model did not finish cleanly", "fail"); }
  let o; try { o = JSON.parse(String(text).replace(/^```(?:json)?\s*|\s*```$/g, "")); } catch { db.llmUsage.failed++; throw fail("Unreadable model output", "fail"); }
  return { out: o, usage: { in: inTok, out: outTok }, tier, model }; }
