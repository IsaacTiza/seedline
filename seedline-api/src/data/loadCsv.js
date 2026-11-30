'use strict';
const fs = require('fs');
const { SECTORS } = require('../feature_config');

class DataError extends Error {}
const NUMERIC = ['firm_age', 'employees', 'owner_female', 'owner_age', 'owner_experience_years', 'owner_tertiary_edu', 'owner_secondary_edu', 'log_assets', 'log_wage_bill', 'log_premises_m2', 'grid_connected', 'generator_use', 'solar_use', 'no_grid_outage_data', 'outage_days_per_month', 'grid_hours_per_day', 'n_appliances', 'high_power_machinery', 'energy_spend_usd_month', 'energy_spend_per_worker_usd', 'resource_efficiency_score', 'uses_formal_finance'];
const TEXT = ['eaid', 'zone', 'state', 'sector'];

// Minimal RFC-4180 style parser (handles quotes); the dataset has no embedded newlines.
function parseCsv(text) {
  const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(f); f = ''; }
    else if (c === '\n') { row.push(f); rows.push(row); row = []; f = ''; }
    else if (c !== '\r') f += c;
  }
  if (f !== '' || row.length) { row.push(f); rows.push(row); }
  return rows;
}

function loadCsvFile(file) {
  const [head, ...body] = parseCsv(fs.readFileSync(file, 'utf8')).filter((r) => r.length > 1);
  const need = [...TEXT, ...NUMERIC];
  const miss = need.filter((c) => !head.includes(c));
  if (miss.length) throw new DataError(`CSV is missing columns: ${miss.join(', ')}`);
  const idx = Object.fromEntries(head.map((h, i) => [h, i]));
  const rows = [], warnings = [];
  let dropped = 0;
  for (const r of body) {
    const o = {};
    for (const c of TEXT) o[c] = (r[idx[c]] || '').trim();
    for (const c of NUMERIC) { const v = (r[idx[c]] || '').trim(); o[c] = v === '' ? null : Number(v); if (o[c] !== null && !Number.isFinite(o[c])) o[c] = null; }
    if (o.uses_formal_finance !== 0 && o.uses_formal_finance !== 1) { dropped++; continue; }
    if (!o.zone || !o.sector) { dropped++; continue; }
    rows.push(o);
  }
  if (!rows.length) throw new DataError('CSV has no usable rows');
  const unknown = [...new Set(rows.map((r) => r.sector))].filter((s) => !SECTORS.includes(s));
  if (unknown.length) throw new DataError(`Unknown sectors in CSV (add to feature_config): ${unknown.join(', ')}`);
  if (dropped) warnings.push(`${dropped} rows dropped (missing target, zone or sector)`);
  return { rows, report: { total: rows.length, dropped, warnings } };
}
module.exports = { loadCsvFile, parseCsv, DataError };
