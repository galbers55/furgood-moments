// Evaluates the exported LightGBM trees in plain JavaScript: no server, no runtime library.
function makeScorer(M) {
  const walk = (n, x) => { while (n.v === undefined) { const v = x[n.f]; n = (v === null || v === undefined || Number.isNaN(v)) ? (n.d ? n.l : n.r) : (v <= n.t ? n.l : n.r); } return n.v; };
  return x => { let z = 0; for (const t of M.trees) z += walk(t, x); return 1 / (1 + Math.exp(-z)); };
}
if (typeof module !== "undefined") module.exports = { makeScorer };
