'use strict';
const fs = require('fs');
const path = require('path');
const config = require('../src/config');
const { loadCsvFile, DataError } = require('../src/data/loadCsv');
const { generate } = require('./make_synthetic');
const { buildArtifacts } = require('../src/ml/pipeline');
const { connect, ensureIndexes } = require('../src/store/mongoStore');

async function main() {
  const synthetic = process.argv.includes('synthetic');
  // 1. Check Mongo first so a bad URI fails fast.
  console.log('Checking MongoDB connection...');
  const { client, db } = await connect(config);
  try {
    console.log(`Connected, database "${config.mongoDb}".`);
    // 2. Load data
    let rows, source;
    if (synthetic) {
      rows = generate(); source = 'synthetic';
      console.log(`Using SYNTHETIC demo data (${rows.length} rows). All API responses will be flagged demo_data.`);
    } else {
      const csv = path.resolve(config.root, config.dataFile);
      if (!fs.existsSync(csv)) throw new DataError(`CSV not found at ${csv}`);
      const r = loadCsvFile(csv);
      rows = r.rows; source = 'peoplesun';
      console.log(`Loaded ${rows.length} rows from ${csv}`);
      r.report.warnings.forEach((w) => console.warn(`WARNING: ${w}`));
    }
    // 3. Train + evaluate
    console.log('Training and evaluating...');
    const art = buildArtifacts(rows, source, { log: (s) => console.log(`  ${s}`) });
    const m = art.metrics;
    // 4. Store
    await ensureIndexes(db);
    await db.collection('firms').deleteMany({});
    for (let i = 0; i < rows.length; i += 500) await db.collection('firms').insertMany(rows.slice(i, i + 500).map((r) => ({ ...r })));
    await db.collection('model').replaceOne({ _id: 'active' }, { _id: 'active', ...art.model }, { upsert: true });
    await db.collection('metrics').replaceOne({ _id: 'active' }, { _id: 'active', ...m }, { upsert: true });
    for (const [name, docs] of [['segments', art.segments], ['zone_summary', art.zoneSummary]]) {
      await db.collection(name).deleteMany({});
      if (docs.length) await db.collection(name).insertMany(docs.map((d) => ({ ...d })));
    }
    // 5. Summary
    console.log('\nSummary');
    console.log(`  Target: ${m.target_name}; ${m.n_positive}/${m.n_total} positive (base rate ${m.base_rate})`);
    console.log(`  AUC by held-out zone: ${Object.entries(m.auc_by_zone).map(([z, v]) => `${z} ${v}`).join(', ')} (mean ${m.auc_mean})`);
    console.log(`  Grouped CV (by enumeration area): AUC ${m.grouped_cv_auc}, PR-AUC ${m.pr_auc}, accuracy ${m.accuracy} vs majority ${m.majority_baseline}`);
    console.log(`  Weak model: ${m.weak_model}. Segments stored: ${art.segments.length}. Zones: ${art.zoneSummary.length}.`);
    console.log(`  Stored in database "${config.mongoDb}" (source: ${source}). Next: npm start`);
  } finally { await client.close(); }
}
main().catch((e) => {
  console.error(e instanceof DataError ? `DATA ERROR: ${e.message}` : `ERROR: ${e.message}`);
  process.exit(1);
});
