// 90-day autopilot projection on synthetic donors. Run: node sim/autopilot_sim.mjs
// HONEST CAVEATS: effects per message are ASSUMED (FG.ASSUME), not measured. Output is a what-if, not evidence.
import fs from "node:fs"; import FG from "../fg-core.js";
const all = {}; FG.AUTO_RULES.forEach(r => all[r.id] = "auto"); const out = { note: "Assumption-driven projection on synthetic donors; not evidence.", assumptions: FG.ASSUME, seeds: [] };
for (const sd of [3, 4, 5, 6, 7]) { const r = FG.simAutopilot(sd, 90, all); out.seeds.push({ seed: sd, sends: r.sent, exceptions: r.exceptions, unsubRatePct: r.unsubRatePct, expectedLiftPct: r.liftPct, holdoutReadPct: r.holdoutReadPct, extraUsdPer1000Emails: r.revPer1000Emails }); }
const m = k => +(out.seeds.reduce((a, s) => a + s[k], 0) / out.seeds.length).toFixed(2); out.mean = { expectedLiftPct: m("expectedLiftPct"), extraUsdPer1000Emails: m("extraUsdPer1000Emails"), unsubRatePct: m("unsubRatePct") };
fs.writeFileSync(new URL("./autopilot_results.json", import.meta.url), JSON.stringify(out, null, 1)); console.log(JSON.stringify(out.mean), out.seeds.map(s => s.holdoutReadPct));
