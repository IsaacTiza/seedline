'use strict';
const { INPUTS, EDUCATION, NGN_PER_USD, allColumns } = require('../feature_config');
const { rowVector } = require('./features');
const { sigmoid } = require('./logreg');
const { efficiencyScore } = require('./efficiency');

class ValidationError extends Error { constructor(fields) { super('Invalid input'); this.fields = fields; } }

const parseBool = (v) => {
  if (v === true || v === 1 || v === '1' || v === 'true') return true;
  if (v === false || v === 0 || v === '0' || v === 'false') return false;
  return undefined;
};
const blank = (v) => v === undefined || v === null || v === '';

// Validate a raw request body. Returns clean values or throws ValidationError({field: message}).
function validate(body, options) {
  const fields = {};
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new ValidationError({ _body: 'Send a JSON object.' });
  const out = {};
  for (const f of INPUTS) {
    const v = body[f.name];
    if (blank(v)) {
      if (f.required) fields[f.name] = `${f.label} is required.`;
      else if (f.type === 'boolean') out[f.name] = f.default === true;
      continue;
    }
    if (f.type === 'boolean') {
      const b = parseBool(v);
      if (b === undefined) fields[f.name] = 'Must be true or false.'; else out[f.name] = b;
    } else if (f.type === 'number') {
      const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN;
      if (!Number.isFinite(n)) fields[f.name] = 'Must be a number.';
      else if (f.integer && !Number.isInteger(n)) fields[f.name] = 'Must be a whole number.';
      else if (n < f.min || n > f.max) fields[f.name] = `Must be between ${f.min} and ${f.max}.`;
      else out[f.name] = n;
    } else {
      const list = f.name === 'zone' ? options.zones : f.name === 'sector' ? options.sectors : f.name === 'owner_education' ? EDUCATION : null;
      if (typeof v !== 'string') fields[f.name] = 'Must be text.';
      else if (list && !list.includes(v)) fields[f.name] = `Must be one of: ${list.join(', ')}.`;
      else out[f.name] = v;
    }
  }
  if (out.zone && out.state !== undefined && !(options.states[out.zone] || []).includes(out.state)) {
    fields.state = `Must be a state in ${out.zone}: ${(options.states[out.zone] || []).join(', ')}.`;
  }
  if (!fields.owner_age && !fields.owner_experience_years && out.owner_experience_years > out.owner_age) {
    fields.owner_experience_years = 'Cannot be more than the owner\'s age.';
  }
  if (Object.keys(fields).length) throw new ValidationError(fields);
  return out;
}

// Convert validated form values into one model row (training-column names).
function toRow(v) {
  const grid = !!v.grid_connected;
  const hasOutage = grid && v.outage_days_per_month !== undefined;
  const spendUsd = v.monthly_energy_spend_ngn / NGN_PER_USD;
  return {
    zone: v.zone, state: v.state || null, sector: v.sector,
    firm_age: v.firm_age, employees: v.employees,
    owner_female: v.owner_female ? 1 : 0, owner_age: v.owner_age, owner_experience_years: v.owner_experience_years,
    owner_tertiary_edu: v.owner_education === 'Tertiary' ? 1 : 0,
    owner_secondary_edu: v.owner_education === 'Secondary or vocational' ? 1 : 0,
    log_assets: Math.log(1 + Math.max(v.asset_value_ngn, 1000)),
    log_wage_bill: Math.log(1 + v.monthly_salary_bill_ngn),
    log_premises_m2: Math.log(1 + v.premises_length_m * v.premises_width_m),
    grid_connected: grid ? 1 : 0, generator_use: v.generator_use ? 1 : 0, solar_use: v.solar_use ? 1 : 0,
    no_grid_outage_data: grid ? 0 : 1,
    outage_days_per_month: hasOutage ? v.outage_days_per_month : null,
    grid_hours_per_day: grid && v.grid_hours_per_day !== undefined ? v.grid_hours_per_day : null,
    n_appliances: v.n_appliances, high_power_machinery: v.high_power_machinery ? 1 : 0,
    energy_spend_per_worker_usd: spendUsd / (v.employees + 1),
  };
}

const pct = (p) => `${Math.round(p * 100)}%`;
function recommend(segment, p, score, base, green) {
  const prob = `Estimated chance of holding a formal bank account is ${pct(p)} (typical business in the data: ${pct(base)})`;
  const eff = `energy efficiency score (proxy) ${Math.round(score)}/100 (green threshold ${green})`;
  switch (segment) {
    case 'Ready+Green': return { name: 'Green Loan', reason: `${prob}, at or above the typical level, and ${eff} is at or above the green threshold. Likely banked and energy-efficient.` };
    case 'Ready': return { name: 'Efficiency Coaching', reason: `${prob}, at or above the typical level, but ${eff} is below the green threshold. Banked-profile business that would gain from energy-efficiency support.` };
    case 'Green-not-bankable': return { name: 'Account Onboarding', reason: `Energy efficiency score (proxy) is ${Math.round(score)}/100, at or above the green threshold of ${green}, but the estimated chance of holding a formal bank account is only ${pct(p)} (typical business in the data: ${pct(base)}). Help opening a formal bank account comes first.` };
    default: return { name: 'Starter Account + Efficiency Coaching', reason: `${prob}, below the typical level, and ${eff} is below the green threshold. Needs a starter bank account and efficiency coaching.` };
  }
}
const segmentFor = (p, score, th) => {
  const ready = p >= th.bankable, green = score >= th.green;
  return ready && green ? 'Ready+Green' : ready ? 'Ready' : green ? 'Green-not-bankable' : 'Needs support';
};

// model: stored model; v: validated values; zoneSummary: zone_summary rows. Pure, no database.
function predict(model, v, zoneSummary = [], demo = model.demo_data) {
  const row = toRow(v);
  const cols = allColumns(model.options.sectors);
  const prep = { columns: model.columns, medians: model.medians, means: model.means, stds: model.stds };
  const z = rowVector(row, prep, cols, true);
  let logit = model.intercept;
  const contrib = z.map((zj, j) => model.weights[j] * zj);
  contrib.forEach((c) => { logit += c; });
  const p = sigmoid(logit);
  const score = efficiencyScore({ spendPerWorker: row.energy_spend_per_worker_usd, generator: row.generator_use, outageDays: row.outage_days_per_month }, model.efficiency_reference);
  const segment = segmentFor(p, score, model.thresholds);
  const top = contrib.map((c, j) => ({ feature: cols[j].name, label: cols[j].label, direction: c >= 0 ? 'up' : 'down', impact: Math.round(Math.abs(c) * 1000) / 1000 }))
    .sort((a, b) => b.impact - a.impact).slice(0, 5);
  const zs = zoneSummary.find((s) => s.zone === v.zone) || {};
  return {
    access_probability: Math.round(p * 10000) / 10000,
    resource_efficiency_score: Math.round(score * 10) / 10,
    segment, top_drivers: top,
    recommended_product: recommend(segment, p, score, model.thresholds.bankable, model.thresholds.green),
    peer: { zone_avg_access: zs.access_rate ?? null, zone_avg_efficiency: zs.avg_efficiency_score ?? null },
    demo_data: !!demo,
  };
}
module.exports = { validate, toRow, predict, segmentFor, ValidationError };
