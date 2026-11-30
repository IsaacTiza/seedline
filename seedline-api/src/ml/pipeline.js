'use strict';
const { fit, auc, prAuc, sigmoid } = require('./logreg');
const { fitPreprocessor, designMatrix } = require('./features');
const { buildReference } = require('./efficiency');
const { allColumns, GREEN_SCORE, SECTORS } = require('../feature_config');
const { buildSegments, buildZoneSummary } = require('./segments');

const LAMBDAS = [0.001, 0.01, 0.1, 1];
const ZONE_WEAK_AUC = 0.58;
const sub = (arr, idx) => idx.map((i) => arr[i]);

// Deterministic GroupKFold (largest groups first into the lightest fold), like scikit-learn.
function groupFolds(groups, k) {
  const cnt = new Map();
  groups.forEach((g) => cnt.set(g, (cnt.get(g) || 0) + 1));
  const order = [...cnt.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
  const load = new Array(k).fill(0), where = new Map();
  for (const [g, c] of order) { const f = load.indexOf(Math.min(...load)); where.set(g, f); load[f] += c; }
  const folds = Array.from({ length: k }, () => []);
  groups.forEach((g, i) => folds[where.get(g)].push(i));
  return folds;
}

// Fit on train rows, return probabilities for test rows.
function fitPredict(rows, tr, te, sectors, lambda) {
  const trainRows = sub(rows, tr), testRows = sub(rows, te);
  const prep = fitPreprocessor(trainRows, sectors);
  const { X, d } = designMatrix(trainRows, prep);
  const m = fit(X, trainRows.map((r) => r.uses_formal_finance), trainRows.length, d, { lambda });
  const T = designMatrix(testRows, prep).X;
  return testRows.map((_, i) => { let z = m.intercept; for (let j = 0; j < d; j++) z += m.weights[j] * T[i * d + j]; return sigmoid(z); });
}

function groupedCvPredictions(rows, sectors, lambda, k = 5) {
  const folds = groupFolds(rows.map((r) => r.eaid), k);
  const P = new Array(rows.length);
  for (const te of folds) {
    const inTe = new Set(te), tr = rows.map((_, i) => i).filter((i) => !inTe.has(i));
    fitPredict(rows, tr, te, sectors, lambda).forEach((p, i) => { P[te[i]] = p; });
  }
  return P;
}

function evaluate(rows, sectors, lambda) {
  const y = rows.map((r) => r.uses_formal_finance);
  const zones = [...new Set(rows.map((r) => r.zone))].sort();
  const aucByZone = {};
  for (const z of zones) {
    const te = [], tr = [];
    rows.forEach((r, i) => (r.zone === z ? te : tr).push(i));
    const a = auc(fitPredict(rows, tr, te, sectors, lambda), sub(y, te));
    if (a !== null) aucByZone[z] = a;
  }
  const P = groupedCvPredictions(rows, sectors, lambda);
  const base = y.reduce((s, v) => s + v, 0) / y.length;
  const acc = y.reduce((s, v, i) => s + ((P[i] >= 0.5 ? 1 : 0) === v ? 1 : 0), 0) / y.length;
  const zv = Object.values(aucByZone);
  return {
    auc_by_zone: aucByZone,
    auc_mean: zv.length ? zv.reduce((s, v) => s + v, 0) / zv.length : null,
    grouped_cv_auc: auc(P, y), pr_auc: prAuc(P, y), accuracy: acc,
    majority_baseline: Math.max(base, 1 - base), base_rate: base,
  };
}

function chooseLambda(rows, sectors) {
  const y = rows.map((r) => r.uses_formal_finance);
  let best = null;
  const table = [];
  for (const lambda of LAMBDAS) {
    const a = auc(groupedCvPredictions(rows, sectors, lambda), y);
    table.push({ lambda, grouped_cv_auc: a });
    if (best === null || a > best.auc + 1e-9) best = { lambda, auc: a };
  }
  return { lambda: best.lambda, table };
}

const LIMITATIONS = [
  'Data covers 3 of Nigeria\'s 6 geopolitical zones.',
  'Sample is rural and peri-urban grid-electrified businesses, not all Nigerian SMEs.',
  'Survey was collected in 2021 and focused on energy use.',
  'The target is bank-account ownership, not borrowing or credit.',
  'No sales, export or audit data are available.',
  'The efficiency score is a proxy and partly reflects business scale.',
  'Small sample (about 1,100 businesses), so estimates are uncertain.',
  'Correlation, not causation.',
  'Not for real lending decisions.',
];
const ATTRIBUTION = 'Pelz, Chinichian, Neyrand & Blechinger (2023), Scientific Data 10:273, CC BY 4.0, doi:10.7910/DVN/GTNEJD';

function buildArtifacts(rows, source = 'peoplesun', { log = () => {} } = {}) {
  const demo = source !== 'peoplesun';
  const sectors = SECTORS.filter((s) => rows.some((r) => r.sector === s));
  const { lambda, table } = chooseLambda(rows, sectors);
  log(`lambda grid (grouped CV AUC): ${table.map((t) => `${t.lambda}: ${t.grouped_cv_auc.toFixed(3)}`).join(', ')} -> chose ${lambda}`);
  const ev = evaluate(rows, sectors, lambda);

  // Serving model: refit on ALL rows.
  const prep = fitPreprocessor(rows, sectors);
  const { X, d } = designMatrix(rows, prep);
  const y = rows.map((r) => r.uses_formal_finance);
  const m = fit(X, y, rows.length, d, { lambda });
  const base = ev.base_rate;
  const labels = allColumns(sectors);
  const states = {};
  for (const r of rows) { (states[r.zone] = states[r.zone] || new Set()).add(r.state); }
  const options = {
    zones: Object.keys(states).sort(),
    states: Object.fromEntries(Object.entries(states).map(([z, s]) => [z, [...s].sort()])),
    sectors,
  };
  const trained_at = new Date().toISOString();
  const model = {
    version: 3, source, demo_data: demo, trained_at, n_rows: rows.length, lambda,
    columns: prep.columns, medians: prep.medians, means: prep.means, stds: prep.stds,
    weights: m.weights, intercept: m.intercept, converged: m.converged,
    thresholds: { bankable: base, green: GREEN_SCORE },
    efficiency_reference: buildReference(rows), options,
  };
  const drivers = m.weights.map((w, j) => ({ feature: labels[j].name, label: labels[j].label, coef: w }))
    .sort((a, b) => Math.abs(b.coef) - Math.abs(a.coef)).slice(0, 10)
    .map((d2) => ({ ...d2, coef: round(d2.coef, 4) }));
  const nPos = y.reduce((s, v) => s + v, 0);
  const metrics = {
    target_name: 'Formal finance access (bank account)',
    target_definition: 'The business has a bank account at a formal financial institution (survey question q214). This is not a loan or credit measure.',
    score_name: 'Energy efficiency score (proxy)',
    source, demo_data: demo,
    auc_mean: round(ev.auc_mean, 3),
    auc_by_zone: Object.fromEntries(Object.entries(ev.auc_by_zone).map(([z, v]) => [z, round(v, 3)])),
    grouped_cv_auc: round(ev.grouped_cv_auc, 3), pr_auc: round(ev.pr_auc, 3),
    accuracy: round(ev.accuracy, 3), majority_baseline: round(ev.majority_baseline, 3), base_rate: round(base, 3),
    n_total: rows.length, n_positive: nPos,
    drivers,
    weak_model: ev.auc_mean === null || ev.auc_mean < ZONE_WEAK_AUC,
    trained_at, lambda,
    limitations: demo ? ['DEMO DATA: synthetic, not real businesses.', ...LIMITATIONS] : LIMITATIONS,
    attribution: demo ? 'Synthetic demo data generated by scripts/make_synthetic.js. Not real survey data.' : ATTRIBUTION,
  };
  return { model, metrics, segments: buildSegments(rows), zoneSummary: buildZoneSummary(rows), evaluation: ev, lambdaTable: table };
}
const round = (v, dp) => (v === null || v === undefined ? v : Math.round(v * 10 ** dp) / 10 ** dp);
module.exports = { buildArtifacts, evaluate, chooseLambda, groupFolds, LAMBDAS, LIMITATIONS, ATTRIBUTION };
