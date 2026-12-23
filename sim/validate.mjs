// Validation of the two learning components on SYNTHETIC data (no real donor data exists yet).
// 1) BG/NBD: fit on a calibration window, predict the holdout window (standard check), and recover true parameters.
// 2) Learning A/B: contextual Thompson sampling vs fixed equal split, regret and traffic on best arm, 20 seeds.
import FG from "../fg-core.js";
import fs from "node:fs";
const out = {};
{ const rng = FG.rngFrom(11), TRUE = { r: 0.5, alpha: 9, a: 1.6, b: 3.2 }, Tw = 78, N = 2500, sims = FG.simBGNBD(N, TRUE, Tw, rng);
  const split = Tw - 26, cal = [], hold = [];
  sims.forEach(s => { const T = Math.max(0, s.T - 26); if (s.start >= split) return; const ts = s.ts.filter(t => t <= T), x = ts.length - 1; cal.push({ x, tx: ts[ts.length - 1], T }); hold.push(s.ts.filter(t => t > T && t <= T + 26).length); });
  const m = FG.bgnbdFit(cal); const bins = {}; cal.forEach((c, i) => { const k = Math.min(c.x, 5), p = FG.bgnbdPredict(m, c.x, c.tx, c.T, 26).expected; (bins[k] = bins[k] || { n: 0, pred: 0, act: 0 }); bins[k].n++; bins[k].pred += p; bins[k].act += hold[i]; });
  out.bgnbd = { n: cal.length, true: TRUE, fit: { r: +m.r.toFixed(3), alpha: +m.alpha.toFixed(2), a: +m.a.toFixed(2), b: +m.b.toFixed(2) },
    holdout_by_repeat_gifts: Object.fromEntries(Object.entries(bins).map(([k, v]) => [k + (k == 5 ? "+" : ""), { donors: v.n, predicted: +(v.pred / v.n).toFixed(3), actual: +(v.act / v.n).toFixed(3) }])),
    total_pred: +Object.values(bins).reduce((s, v) => s + v.pred, 0).toFixed(1), total_actual: Object.values(bins).reduce((s, v) => s + v.act, 0) }; }
{ const PERS = ["heart", "gratitude", "impact", "social", "quick"], W = [.35, .2, .2, .1, .15], VIS = 12000, SEEDS = 20, res = { bandit: [], uniform: [], best: [], shareBest: [], lift: [] };
  const arms = ["frame", "ladder", "cta"], ctxFor = () => ({ match: true, socialStat: "demo" });
  // oracle: per persona, best joint expected revenue per visit among all arm combos
  const combos = []; for (const f of FG.EXPERIMENTS.frame.arms) for (const l of FG.EXPERIMENTS.ladder.arms) for (const c of FG.EXPERIMENTS.cta.arms) combos.push({ frame: f, ladder: l, cta: c });
  const val = (p, a) => { const t = FG.trueResponse(p, a); return t.pConv * t.mean; };
  const oracle = Object.fromEntries(PERS.map(p => [p, Math.max(...combos.map(a => val(p, a)))]));
  for (let s = 0; s < SEEDS; s++) { const rng = FG.rngFrom(100 + s), post = FG.newPost(); let rb = 0, ru = 0, ro = 0, hit = 0, last = 0;
    for (let v = 0; v < VIS; v++) { let u = rng(), pi = 0; while (u > W[pi]) { u -= W[pi]; pi++; } const p = PERS[pi], ctx = ctxFor();
      const ch = FG.chooseArms(post, p, ctx, rng), a = ch.arms; const t = FG.trueResponse(p, a), conv = rng() < t.pConv, amt = conv ? Math.max(1, Math.round(t.mean * (0.6 + 0.8 * rng()))) : 0;
      FG.ingest(post, { t: "imp", persona: p, arms: a, holdout: ch.holdout }); if (conv) FG.ingest(post, { t: "gift", persona: p, arms: a, holdout: ch.holdout, amount: amt });
      rb += amt; ro += oracle[p] * 1; const ua = { frame: FG.EXPERIMENTS.frame.arms[Math.floor(rng() * 4)], ladder: FG.EXPERIMENTS.ladder.arms[Math.floor(rng() * 3)], cta: FG.EXPERIMENTS.cta.arms[Math.floor(rng() * 3)] };
      const tu = FG.trueResponse(p, ua); ru += rng() < tu.pConv ? tu.mean : 0;
      if (v >= VIS - 2000) { last++; if (!ch.holdout && val(p, a) >= 0.93 * oracle[p]) hit++; } }
    const L = FG.lift(post); res.bandit.push(rb); res.uniform.push(ru); res.best.push(ro); res.shareBest.push(hit / last); res.lift.push(L.revLift); }
  const m = a => a.reduce((x, y) => x + y, 0) / a.length, sd = a => Math.sqrt(m(a.map(x => (x - m(a)) ** 2)));
  out.ab = { visitors: VIS, seeds: SEEDS, revenue_bandit: +m(res.bandit).toFixed(0), revenue_uniform_split: +m(res.uniform).toFixed(0), revenue_oracle_expected: +m(res.best).toFixed(0),
    bandit_vs_uniform_pct: +(100 * (m(res.bandit) / m(res.uniform) - 1)).toFixed(1), regret_vs_oracle_pct: +(100 * (1 - m(res.bandit) / m(res.best))).toFixed(1),
    last2000_share_within_7pct_of_best_pct: +(100 * m(res.shareBest)).toFixed(1), measured_lift_vs_holdout_pct_mean: +(100 * m(res.lift)).toFixed(1), measured_lift_sd_pct: +(100 * sd(res.lift)).toFixed(1) }; }
fs.writeFileSync(new URL("results.json", import.meta.url), JSON.stringify(out, null, 2)); console.log(JSON.stringify(out, null, 2));
