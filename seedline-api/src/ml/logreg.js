'use strict';
const sigmoid = (z) => (z >= 0 ? 1 / (1 + Math.exp(-z)) : Math.exp(z) / (1 + Math.exp(z)));

// Mean log-loss + 0.5*lambda*||w||^2 (intercept unpenalised), full-batch gradient descent. X is flat n*d.
// Equivalent to scikit-learn C = 1/(lambda*n).
function fit(X, y, n, d, { lr = 0.5, epochs = 6000, lambda = 0.01, tol = 1e-9 } = {}) {
  const w = new Float64Array(d), grad = new Float64Array(d);
  let b = 0, prev = Infinity, loss = 0, ep = 0, converged = false;
  for (ep = 0; ep < epochs; ep++) {
    grad.fill(0);
    let gb = 0; loss = 0;
    for (let i = 0; i < n; i++) {
      const off = i * d;
      let z = b;
      for (let j = 0; j < d; j++) z += w[j] * X[off + j];
      const p = sigmoid(z), err = p - y[i];
      gb += err;
      for (let j = 0; j < d; j++) grad[j] += err * X[off + j];
      loss -= y[i] === 1 ? Math.log(Math.max(p, 1e-12)) : Math.log(Math.max(1 - p, 1e-12));
    }
    loss /= n;
    let reg = 0;
    for (let j = 0; j < d; j++) reg += w[j] * w[j];
    loss += 0.5 * lambda * reg;
    if (Math.abs(prev - loss) < tol) { converged = true; break; }
    for (let j = 0; j < d; j++) w[j] -= lr * (grad[j] / n + lambda * w[j]);
    b -= (lr * gb) / n;
    prev = loss;
  }
  return { weights: Array.from(w), intercept: b, epochs: ep, loss, converged };
}

// Rank-based AUC (Mann-Whitney), ties get average ranks. null if a class is missing.
function auc(scores, labels) {
  const n = scores.length;
  const idx = Array.from({ length: n }, (_, i) => i).sort((a, b) => scores[a] - scores[b]);
  const ranks = new Float64Array(n);
  for (let i = 0; i < n;) {
    let j = i;
    while (j + 1 < n && scores[idx[j + 1]] === scores[idx[i]]) j++;
    const r = (i + j) / 2 + 1;
    for (let k = i; k <= j; k++) ranks[idx[k]] = r;
    i = j + 1;
  }
  let nPos = 0, sumPos = 0;
  for (let i = 0; i < n; i++) if (labels[i] === 1) { nPos++; sumPos += ranks[i]; }
  const nNeg = n - nPos;
  if (!nPos || !nNeg) return null;
  return (sumPos - (nPos * (nPos + 1)) / 2) / (nPos * nNeg);
}

// Average precision (same definition as sklearn average_precision_score, ties grouped).
function prAuc(scores, labels) {
  const n = scores.length;
  const idx = Array.from({ length: n }, (_, i) => i).sort((a, b) => scores[b] - scores[a]);
  const totalPos = labels.reduce((s, v) => s + (v === 1 ? 1 : 0), 0);
  if (!totalPos) return null;
  let tp = 0, fp = 0, ap = 0, prevRecall = 0;
  for (let i = 0; i < n;) {
    let j = i;
    while (j + 1 < n && scores[idx[j + 1]] === scores[idx[i]]) j++;
    for (let k = i; k <= j; k++) { if (labels[idx[k]] === 1) tp++; else fp++; }
    const recall = tp / totalPos, precision = tp / (tp + fp);
    ap += (recall - prevRecall) * precision;
    prevRecall = recall;
    i = j + 1;
  }
  return ap;
}
module.exports = { sigmoid, fit, auc, prAuc };
