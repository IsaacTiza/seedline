'use strict';
const { allColumns } = require('../feature_config');

const median = (v) => { const a = v.filter((x) => x !== null && Number.isFinite(x)).sort((p, q) => p - q); if (!a.length) return 0; const m = a.length >> 1; return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; };

// Raw (unfilled) value of a model column for a row object.
function rawValue(row, col) {
  if (col.sector) return row.sector === col.sector ? 1 : 0;
  const v = row[col.name];
  return v === undefined ? null : v;
}

// Medians / means / stds come from the training rows only.
function fitPreprocessor(rows, sectors) {
  const columns = allColumns(sectors);
  const medians = {}, means = [], stds = [];
  for (const c of columns) if (c.fill === 'median') medians[c.name] = median(rows.map((r) => rawValue(r, c)));
  const prep = { columns: columns.map((c) => c.name), medians, means: [], stds: [] };
  const X = rows.map((r) => rowVector(r, prep, columns, false));
  for (let j = 0; j < columns.length; j++) {
    let s = 0; for (const x of X) s += x[j];
    const m = s / X.length;
    let ss = 0; for (const x of X) ss += (x[j] - m) ** 2;
    const sd = Math.sqrt(ss / X.length);
    means.push(m); stds.push(sd > 1e-12 ? sd : 1); // guard std = 0
  }
  prep.means = means; prep.stds = stds;
  return prep;
}

function rowVector(row, prep, columns, standardise = true) {
  const cols = columns || allColumns(prep.columns.filter((n) => n.startsWith('sector=')).map((n) => n.slice(7)));
  const out = new Array(cols.length);
  for (let j = 0; j < cols.length; j++) {
    const c = cols[j];
    let v = rawValue(row, c);
    if (v === null || !Number.isFinite(v)) v = c.fill === 'median' ? prep.medians[c.name] : 0;
    if (c.log1p) v = Math.log1p(Math.max(v, 0));
    out[j] = standardise ? (v - prep.means[j]) / prep.stds[j] : v;
  }
  return out;
}

function designMatrix(rows, prep) {
  const cols = allColumns(prep.columns.filter((n) => n.startsWith('sector=')).map((n) => n.slice(7)));
  const d = cols.length, X = new Float64Array(rows.length * d);
  rows.forEach((r, i) => X.set(rowVector(r, prep, cols, true), i * d));
  return { X, d };
}
module.exports = { median, fitPreprocessor, rowVector, designMatrix };
