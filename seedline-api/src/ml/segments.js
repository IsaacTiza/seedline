'use strict';
const { sizeBand } = require('../feature_config');
const MIN_FIRMS = 8;
const round = (v, dp) => Math.round(v * 10 ** dp) / 10 ** dp;
const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// zone x sector x size groups with at least MIN_FIRMS businesses. Unranked (rank is added after filtering).
function buildSegments(rows) {
  const g = new Map();
  for (const r of rows) {
    if (r.employees === null || r.employees === undefined) continue;
    const size = sizeBand(r.employees), key = `${r.zone}|${r.sector}|${size}`;
    const a = g.get(key) || { zone: r.zone, sector: r.sector, size, n: 0, pos: 0, eff: 0 };
    a.n++; a.pos += r.uses_formal_finance; a.eff += r.resource_efficiency_score;
    g.set(key, a);
  }
  const out = [];
  for (const a of g.values()) {
    if (a.n < MIN_FIRMS) continue;
    const access = a.pos / a.n, eff = a.eff / a.n;
    out.push({
      id: `${slug(a.zone)}_${slug(a.sector)}_${slug(a.size)}`, zone: a.zone, sector: a.sector, size: a.size, firms: a.n,
      access_rate: round(access, 4), avg_efficiency: round(eff, 2), access_gap: round(1 - access, 4),
      priority_score: round(((1 - access) * eff) / 100, 4),
    });
  }
  return out;
}

function buildZoneSummary(rows) {
  const g = new Map();
  for (const r of rows) {
    const a = g.get(r.zone) || { zone: r.zone, firms: 0, pos: 0, eff: 0 };
    a.firms++; a.pos += r.uses_formal_finance; a.eff += r.resource_efficiency_score; g.set(r.zone, a);
  }
  return [...g.values()].sort((a, b) => (a.zone < b.zone ? -1 : 1))
    .map((a) => ({ zone: a.zone, firms: a.firms, access_rate: round(a.pos / a.firms, 4), avg_efficiency_score: round(a.eff / a.firms, 2) }));
}

// Filter, sort by priority_score desc, then number ranks 1..n over the filtered list.
function filterAndRank(segments, { zone, sector, size } = {}) {
  return segments
    .filter((s) => (!zone || s.zone === zone) && (!sector || s.sector === sector) && (!size || s.size === size))
    .sort((a, b) => b.priority_score - a.priority_score || (a.id < b.id ? -1 : 1))
    .map((s, i) => ({ id: s.id, rank: i + 1, zone: s.zone, sector: s.sector, size: s.size, firms: s.firms, access_rate: s.access_rate, avg_efficiency: s.avg_efficiency, access_gap: s.access_gap, priority_score: s.priority_score }));
}
module.exports = { buildSegments, buildZoneSummary, filterAndRank, MIN_FIRMS };
