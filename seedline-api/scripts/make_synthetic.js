'use strict';
// Synthetic DEMO data in the same columns as clean_data.csv. Not real. Seeded so it is reproducible.
const { efficiencyScore, buildReference } = require('../src/ml/efficiency');
const { SECTORS, NGN_PER_USD } = require('../src/feature_config');
const { sigmoid } = require('../src/ml/logreg');

const ZONES = { 'North West': ['Kaduna', 'Kano', 'Katsina', 'Zamfara'], 'North Central': ['Kogi', 'Niger', 'Federal Capital Territory', 'Nassarawa'], 'South South': ['Delta', 'Rivers', 'Edo', 'Akwa Ibom'] };
function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

function generate(n = 1000, seed = 7) {
  const r = rng(seed), pick = (a) => a[Math.floor(r() * a.length)], norm = () => Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(2 * Math.PI * r());
  const rows = [];
  for (let i = 0; i < n; i++) {
    const zone = pick(Object.keys(ZONES)), state = pick(ZONES[zone]);
    const employees = Math.min(20, Math.floor(-Math.log(1 - r()) * 1.6));
    const grid = r() < 0.85 ? 1 : 0, gen = r() < (grid ? 0.55 : 0.8) ? 1 : 0, solar = r() < 0.1 ? 1 : 0;
    const age = Math.round(Math.min(80, Math.max(18, 38 + 10 * norm())));
    const edu = r(), tert = edu > 0.75 ? 1 : 0, sec = edu <= 0.75 && edu > 0.3 ? 1 : 0;
    const logAssets = Math.min(15.4, Math.max(6.9, 11.5 + 1.4 * norm() + 0.15 * employees));
    const outage = grid ? Math.round(Math.min(30, Math.max(0, 12 + 8 * norm()))) : null;
    const spendUsd = Math.max(0, Math.exp(2.8 + 0.9 * norm()) * (1 + 0.1 * employees));
    const app = Math.min(11, Math.max(2, Math.round(4 + 1.5 * norm() + 0.3 * employees)));
    const z = -0.2 + 0.25 * (logAssets - 11.5) + 0.35 * tert + 0.12 * Math.min(employees, 5) + 0.3 * grid - 0.015 * (outage ?? 12) + 0.1 * norm();
    rows.push({
      eaid: `SYN_${Math.floor(i / 5)}`, zone, state, sector: pick(SECTORS),
      firm_age: Math.min(40, Math.floor(-Math.log(1 - r()) * 7)), employees, owner_female: r() < 0.4 ? 1 : 0,
      owner_age: age, owner_experience_years: Math.max(1, Math.min(age - 16, Math.round(8 + 6 * norm()))),
      owner_tertiary_edu: tert, owner_secondary_edu: sec, log_assets: logAssets,
      log_wage_bill: Math.max(0, 9.5 + 1.5 * norm() + 0.2 * employees), log_premises_m2: Math.max(1.6, 3 + 1.1 * norm()),
      grid_connected: grid, generator_use: gen, solar_use: solar, no_grid_outage_data: grid ? 0 : 1,
      outage_days_per_month: outage, grid_hours_per_day: grid ? Math.min(24, Math.max(0, 12 + 5 * norm())) : null,
      n_appliances: app, high_power_machinery: r() < 0.2 ? 1 : 0,
      energy_spend_usd_month: spendUsd, energy_spend_per_worker_usd: spendUsd / (employees + 1),
      uses_formal_finance: r() < sigmoid(z + 0.4) ? 1 : 0,
    });
  }
  const ref = buildReference(rows);
  for (const row of rows) row.resource_efficiency_score = efficiencyScore({ spendPerWorker: row.energy_spend_per_worker_usd, generator: row.generator_use, outageDays: row.outage_days_per_month }, ref);
  return rows;
}
module.exports = { generate, NGN_PER_USD };
