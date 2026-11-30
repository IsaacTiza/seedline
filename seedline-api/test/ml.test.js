'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { real, synthetic } = require('./fixture');
const { fit, auc, prAuc, sigmoid } = require('../src/ml/logreg');
const { pctRank, quantiles, efficiencyScore } = require('../src/ml/efficiency');
const { parseCsv } = require('../src/data/loadCsv');
const { validate, toRow, ValidationError } = require('../src/ml/predict');
const { groupFolds } = require('../src/ml/pipeline');
const { filterAndRank, MIN_FIRMS } = require('../src/ml/segments');
const { COLUMNS, allColumns, INPUTS, SECTORS } = require('../src/feature_config');

const REF = { 'North West': 0.655, 'North Central': 0.72, 'South South': 0.686 };

test('logistic regression recovers a known signal', () => {
  const n = 600, d = 2, X = new Float64Array(n * d), y = [];
  let s = 1; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < n; i++) { X[i * 2] = rnd() * 4 - 2; X[i * 2 + 1] = rnd() * 4 - 2; y.push(rnd() < sigmoid(2 * X[i * 2] - 1 * X[i * 2 + 1] + 0.5) ? 1 : 0); }
  const m = fit(X, y, n, d, { lambda: 0.001 });
  assert.ok(m.weights[0] > 1.4 && m.weights[0] < 2.8, `w0 ${m.weights[0]}`);
  assert.ok(m.weights[1] < -0.5 && m.weights[1] > -1.6, `w1 ${m.weights[1]}`);
});

test('auc and pr-auc basics', () => {
  assert.strictEqual(auc([0.1, 0.4, 0.35, 0.8], [0, 0, 1, 1]), 0.75);
  assert.strictEqual(auc([0.5, 0.5], [0, 1]), 0.5);
  assert.strictEqual(auc([0.1, 0.2], [1, 1]), null);
  assert.ok(Math.abs(prAuc([0.1, 0.4, 0.35, 0.8], [0, 0, 1, 1]) - 0.8333333) < 1e-6);
});

test('Node training matches the scikit-learn reference within 0.03 AUC', () => {
  const m = real().art.metrics;
  for (const [z, r] of Object.entries(REF)) assert.ok(Math.abs(m.auc_by_zone[z] - r) <= 0.03, `${z}: ${m.auc_by_zone[z]} vs ${r}`);
  assert.ok(Math.abs(m.grouped_cv_auc - 0.712) <= 0.03);
  assert.ok(Math.abs(m.pr_auc - 0.767) <= 0.03);
  assert.ok(Math.abs(m.accuracy - 0.663) <= 0.03);
  assert.strictEqual(m.n_total, 1122); assert.strictEqual(m.n_positive, 663);
  assert.ok(Math.abs(m.base_rate - 0.591) < 0.001);
  assert.strictEqual(m.weak_model, false);
  assert.strictEqual(m.demo_data, false); assert.strictEqual(m.source, 'peoplesun');
});

test('serving model is refit on all rows, finite, with a threshold at the base rate', () => {
  const { model } = real().art;
  assert.strictEqual(model.n_rows, 1122);
  assert.ok(model.weights.every(Number.isFinite) && Number.isFinite(model.intercept));
  assert.strictEqual(model.weights.length, COLUMNS.length + model.options.sectors.length);
  assert.strictEqual(model.columns.length, model.weights.length);
  assert.ok(model.stds.every((x) => x > 0));
  assert.ok(Math.abs(model.thresholds.bankable - 663 / 1122) < 1e-9);
  assert.strictEqual(model.thresholds.green, 60);
  assert.ok(model.efficiency_reference.energy_spend_per_worker_usd.length <= 1000);
  assert.ok([0.001, 0.01, 0.1, 1].includes(model.lambda));
});

test('every config column and sector has a label and a trained weight', () => {
  const { model } = real().art;
  for (const c of allColumns(model.options.sectors)) { assert.ok(c.label, c.name); assert.ok(model.columns.includes(c.name), c.name); }
  for (const s of real().rows.map((r) => r.sector)) assert.ok(SECTORS.includes(s));
});

test('efficiency score reproduces the dataset score and handles ties and missing outage', () => {
  const { rows, art } = real();
  const ref = art.model.efficiency_reference;
  let worst = 0;
  for (const r of rows) worst = Math.max(worst, Math.abs(efficiencyScore({ spendPerWorker: r.energy_spend_per_worker_usd, generator: r.generator_use, outageDays: r.outage_days_per_month }, ref) - r.resource_efficiency_score));
  assert.ok(worst < 1.5, `max abs diff ${worst}`);
  assert.strictEqual(pctRank(5, [5, 5, 5, 5]), 0.5);
  assert.strictEqual(pctRank(-1, [1, 2, 3]), 0);
  assert.strictEqual(pctRank(9, [1, 2, 3]), 1);
  assert.strictEqual(quantiles(Array.from({ length: 5000 }, (_, i) => i)).length, 1000);
  const miss = efficiencyScore({ spendPerWorker: 0, generator: 0, outageDays: null }, ref);
  assert.ok(Math.abs(miss - 100 * (0.5 * 1 + 0.25 + 0.25 * 0.5)) < 30); // best spend rank, no generator, mid outage
});

test('groupFolds keeps each group in one fold and covers all rows', () => {
  const g = Array.from({ length: 100 }, (_, i) => `g${i % 23}`);
  const folds = groupFolds(g, 5);
  assert.strictEqual(folds.flat().length, 100);
  const owner = {};
  folds.forEach((f, k) => f.forEach((i) => { assert.ok(owner[g[i]] === undefined || owner[g[i]] === k); owner[g[i]] = k; }));
});

test('segments: size bands, minimum firms, formulas, rank after filtering', () => {
  const { art } = real();
  assert.ok(art.segments.length > 5);
  for (const s of art.segments) {
    assert.ok(s.firms >= MIN_FIRMS);
    assert.ok(['Solo', 'Small', 'Growing'].includes(s.size));
    assert.ok(Math.abs(s.access_gap - (1 - s.access_rate)) < 1e-3);
    assert.ok(Math.abs(s.priority_score - (s.access_gap * s.avg_efficiency) / 100) < 1e-3);
  }
  const all = filterAndRank(art.segments, {});
  assert.deepStrictEqual(all.map((s) => s.rank), all.map((_, i) => i + 1));
  const z = art.segments[0].zone;
  const f = filterAndRank(art.segments, { zone: z });
  assert.ok(f.every((s) => s.zone === z)); assert.strictEqual(f[0].rank, 1);
  assert.deepStrictEqual(filterAndRank(art.segments, { zone: 'Atlantis' }), []);
  assert.strictEqual(art.zoneSummary.reduce((s, z2) => s + z2.firms, 0), 1122);
});

test('toRow applies the documented transforms', () => {
  const v = validate({ zone: 'North West', sector: 'Food', firm_age: 3, employees: 3, owner_age: 30, owner_experience_years: 5, owner_education: 'Tertiary', asset_value_ngn: 500, monthly_salary_bill_ngn: 0, premises_length_m: 4, premises_width_m: 5, n_appliances: 3, monthly_energy_spend_ngn: 41000, grid_connected: false, outage_days_per_month: 9 }, real().art.model.options);
  const r = toRow(v);
  assert.ok(Math.abs(r.log_assets - Math.log(1 + 1000)) < 1e-12);
  assert.strictEqual(r.log_wage_bill, 0);
  assert.ok(Math.abs(r.log_premises_m2 - Math.log(21)) < 1e-12);
  assert.strictEqual(r.owner_tertiary_edu, 1); assert.strictEqual(r.owner_secondary_edu, 0);
  assert.strictEqual(r.no_grid_outage_data, 1); assert.strictEqual(r.outage_days_per_month, null);
  assert.ok(Math.abs(r.energy_spend_per_worker_usd - 41000 / 410 / 4) < 1e-9);
});

test('validation reports per-field errors', () => {
  const o = real().art.model.options;
  assert.throws(() => validate({}, o), (e) => e instanceof ValidationError && 'zone' in e.fields && 'employees' in e.fields);
  assert.throws(() => validate(null, o), ValidationError);
  const ok = require('./fixture').base;
  assert.throws(() => validate({ ...ok, owner_age: 12 }, o), (e) => 'owner_age' in e.fields);
  assert.throws(() => validate({ ...ok, employees: 1.5 }, o), (e) => 'employees' in e.fields);
  assert.throws(() => validate({ ...ok, zone: 'Mars' }, o), (e) => 'zone' in e.fields);
  assert.throws(() => validate({ ...ok, state: 'Kano' }, o), (e) => 'state' in e.fields); // Kano is not in North Central
  assert.throws(() => validate({ ...ok, owner_experience_years: 60 }, o), (e) => 'owner_experience_years' in e.fields);
  assert.throws(() => validate({ ...ok, grid_connected: 'maybe' }, o), (e) => 'grid_connected' in e.fields);
  assert.doesNotThrow(() => validate({ ...ok, outage_days_per_month: undefined, grid_hours_per_day: undefined }, o));
});

test('feature inputs are all documented', () => {
  for (const f of INPUTS) { assert.ok(f.name && f.label && ['number', 'boolean', 'select'].includes(f.type)); if (f.type === 'number') assert.ok(f.min < f.max && f.default >= f.min && f.default <= f.max, f.name); }
});

test('synthetic data trains and is flagged demo', () => {
  const m = synthetic().art.metrics;
  assert.strictEqual(m.demo_data, true); assert.strictEqual(m.source, 'synthetic');
  assert.ok(synthetic().art.model.demo_data);
});

test('parseCsv handles quotes and blanks', () => {
  assert.deepStrictEqual(parseCsv('a,b\n"x,1",\n'), [['a', 'b'], ['x,1', '']]);
});
