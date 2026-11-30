'use strict';
const MAX_Q = 1000;

// Up to 1,000 evenly spaced quantiles of the non-missing values (sorted ascending).
function quantiles(values) {
  const v = values.filter((x) => x !== null && x !== undefined && Number.isFinite(x)).sort((a, b) => a - b);
  if (v.length <= MAX_Q) return v.slice();
  const out = [];
  for (let i = 0; i < MAX_Q; i++) out.push(v[Math.round((i * (v.length - 1)) / (MAX_Q - 1))]);
  return out;
}

// Percentile rank in [0,1] of x within sorted reference q; ties share the average rank (as pandas rank(pct=True)).
function pctRank(x, q) {
  const n = q.length;
  if (!n) return 0.5;
  let lo = 0, hi = n;
  while (lo < hi) { const m = (lo + hi) >> 1; if (q[m] < x) lo = m + 1; else hi = m; }
  const less = lo;
  hi = n;
  while (lo < hi) { const m = (lo + hi) >> 1; if (q[m] <= x) lo = m + 1; else hi = m; }
  const eq = lo - less;
  return Math.min(1, Math.max(0, (less + eq / 2) / n));
}

// Energy efficiency score (proxy), 0-100. Missing outage days = rank 0.5.
function efficiencyScore({ spendPerWorker, generator, outageDays }, ref) {
  const spendRank = pctRank(spendPerWorker, ref.energy_spend_per_worker_usd);
  const outRank = outageDays === null || outageDays === undefined ? 0.5 : pctRank(outageDays, ref.outage_days_per_month);
  const s = 100 * (0.5 * (1 - spendRank) + 0.25 * (1 - (generator ? 1 : 0)) + 0.25 * (1 - outRank));
  return Math.round(s * 100) / 100;
}
const buildReference = (rows) => ({
  energy_spend_per_worker_usd: quantiles(rows.map((r) => r.energy_spend_per_worker_usd)),
  outage_days_per_month: quantiles(rows.map((r) => r.outage_days_per_month)),
});
module.exports = { quantiles, pctRank, efficiencyScore, buildReference, MAX_Q };
