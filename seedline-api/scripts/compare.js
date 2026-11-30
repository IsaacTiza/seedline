'use strict';
// Prints Node training results next to the scikit-learn reference numbers.
const path = require('path');
const { loadCsvFile } = require('../src/data/loadCsv');
const { buildArtifacts } = require('../src/ml/pipeline');
const REF = { zone: { 'North West': 0.655, 'North Central': 0.72, 'South South': 0.686 }, mean: 0.687, cv: 0.712, pr: 0.767, acc: 0.663, maj: 0.591 };
const { rows } = loadCsvFile(path.join(__dirname, '..', 'data', 'clean_data.csv'));
const t = Date.now();
const a = buildArtifacts(rows, 'peoplesun', { log: console.log });
const m = a.metrics, f = (v) => v.toFixed(3);
console.log(`trained in ${((Date.now() - t) / 1000).toFixed(1)}s, serving model converged: ${a.model.converged}`);
console.log('metric                   node    sklearn  diff');
const line = (n, x, r) => console.log(`${n.padEnd(22)} ${f(x)}   ${f(r)}   ${(x - r >= 0 ? '+' : '') + f(x - r)}`);
for (const z of Object.keys(REF.zone)) line(`AUC ${z}`, m.auc_by_zone[z], REF.zone[z]);
line('AUC zone mean', m.auc_mean, REF.mean); line('grouped CV AUC', m.grouped_cv_auc, REF.cv); line('PR-AUC', m.pr_auc, REF.pr);
line('accuracy @0.5', m.accuracy, REF.acc); line('majority baseline', m.majority_baseline, REF.maj);
console.log('base rate', m.base_rate, 'n', m.n_total, 'positives', m.n_positive);
