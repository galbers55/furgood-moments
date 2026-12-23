// Optional LLM layer (server side only). OFF by default. The API key comes from ANTHROPIC_API_KEY in the environment and is never sent to a browser.
// Uses the official Anthropic SDK, loaded only when the layer is on and a key exists:  npm install @anthropic-ai/sdk   (the rest of the server has no dependencies).
import FG from "../fg-core.js";
let testClient = null; export const setLlmClient = c => { testClient = c; };
async function client() { if (testClient) return testClient; if (!process.env.ANTHROPIC_API_KEY) return null; try { const m = await import("@anthropic-ai/sdk"); const A = m.default || m.Anthropic; return new A({ apiKey: process.env.ANTHROPIC_API_KEY, maxRetries: 1, timeout: 30000 }); } catch { return null; } }
export const keyConfigured = () => !!(testClient || process.env.ANTHROPIC_API_KEY);
export const cfgOf = db => Object.assign({}, FG.LLM.DEFAULTS, db.llm || {});
// One model call: budget is checked BEFORE (worst case reserved) and actual usage recorded AFTER. Throws on anything unusable; callers fall back to templates or the rules reader.
export async function callModel(db, now, { system, user, schema }) {
  const cfg = cfgOf(db); if (!cfg.enabled || !cfg.ack) throw Object.assign(new Error("LLM layer is off"), { code: "off" });
  const est = { inTok: FG.estTokens(system) + FG.estTokens(user), maxOut: cfg.maxOut }; db.llmUsage = FG.llmUsage(db.llmUsage, now); const chk = FG.llmCheck(db.llmUsage, cfg, est, now);
  if (!chk.ok) { db.llmUsage.blocked++; throw Object.assign(new Error(chk.reason), { code: "budget" }); }
  const c = await client(); if (!c) throw Object.assign(new Error("No API key or SDK available"), { code: "nokey" });
  let r; try { r = await c.messages.create({ model: FG.LLM.MODEL, max_tokens: cfg.maxOut, system, messages: [{ role: "user", content: user }], output_config: { effort: "low", format: { type: "json_schema", schema } } }); } catch (e) { db.llmUsage.failed++; throw Object.assign(new Error("Model call failed"), { code: "fail" }); }
  const u = r.usage || {}; db.llmUsage.inTok += u.input_tokens || est.inTok; db.llmUsage.outTok += u.output_tokens || 0; db.llmUsage.calls++;
  if (r.stop_reason !== "end_turn") { db.llmUsage.failed++; throw Object.assign(new Error("Model did not finish cleanly (" + r.stop_reason + ")"), { code: "fail" }); }
  const t = (r.content || []).find(b => b.type === "text"); let o; try { o = JSON.parse(t ? t.text : ""); } catch { db.llmUsage.failed++; throw Object.assign(new Error("Unreadable model output"), { code: "fail" }); }
  return { out: o, usage: { in: u.input_tokens || 0, out: u.output_tokens || 0 } }; }
