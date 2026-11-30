'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { real, synthetic, base, strong, weak, mixed, greenNotBankable } = require('./fixture');
const { createHandlers } = require('../src/handlers');
const { INPUTS } = require('../src/feature_config');

const h = () => createHandlers(real().store, { logPredictions: true });

test('GET /health', async () => { assert.deepStrictEqual((await h().health()).body, { status: 'ok' }); });

test('GET /options', async () => {
  const b = (await h().options()).body;
  assert.deepStrictEqual(b.zones, ['North Central', 'North West', 'South South']);
  assert.deepStrictEqual(b.size_bands, ['Solo', 'Small', 'Growing']);
  assert.ok(b.states['North West'].includes('Kano') && b.sectors.includes('Food'));
  assert.strictEqual(b.features.length, INPUTS.length);
  for (const f of b.features) for (const k of ['name', 'label', 'type', 'min', 'max', 'default', 'options', 'help', 'required']) assert.ok(k in f, `${f.name}.${k}`);
  assert.deepStrictEqual(b.features.find((f) => f.name === 'zone').options, b.zones);
});

test('POST /predict: contract shape, ranges, peer, demo flag', async () => {
  const r = await h().predict(base);
  assert.strictEqual(r.status, 200);
  const b = r.body;
  assert.ok(b.access_probability >= 0 && b.access_probability <= 1);
  assert.ok(b.resource_efficiency_score >= 0 && b.resource_efficiency_score <= 100);
  assert.ok(['Ready+Green', 'Ready', 'Green-not-bankable', 'Needs support'].includes(b.segment));
  assert.strictEqual(b.top_drivers.length, 5);
  for (const d of b.top_drivers) { assert.ok(d.feature && d.label && ['up', 'down'].includes(d.direction) && d.impact >= 0); }
  assert.ok(b.top_drivers[0].impact >= b.top_drivers[4].impact);
  assert.ok(b.recommended_product.name && b.recommended_product.reason);
  assert.ok(b.peer.zone_avg_access > 0 && b.peer.zone_avg_efficiency > 0);
  assert.strictEqual(b.demo_data, false);
  assert.strictEqual(real().store.logs.length >= 1, true);
});

test('POST /predict: bad input gives 400 with per-field messages', async () => {
  const r = await h().predict({ ...base, employees: -3, zone: 'Mars', owner_age: 'abc' });
  assert.strictEqual(r.status, 400);
  assert.ok(r.body.error);
  assert.deepStrictEqual(Object.keys(r.body.fields).sort(), ['employees', 'owner_age', 'zone']);
  assert.strictEqual((await h().predict({})).status, 400);
});

test('three example businesses and all four segments are reachable', async () => {
  const run = async (x) => (await h().predict(x)).body;
  const s = await run(strong), w = await run(weak), m = await run(mixed), g = await run(greenNotBankable);
  assert.ok(s.access_probability > w.access_probability);
  assert.ok(s.resource_efficiency_score > w.resource_efficiency_score);
  assert.strictEqual(s.segment, 'Ready+Green');
  assert.strictEqual(m.segment, 'Ready');
  assert.strictEqual(g.segment, 'Green-not-bankable');
  assert.strictEqual(w.segment, 'Needs support');
  assert.deepStrictEqual([s, m, g, w].map((x) => x.recommended_product.name), ['Green Loan', 'Efficiency Coaching', 'Account Onboarding', 'Starter Account + Efficiency Coaching']);
  assert.match(g.recommended_product.reason, /bank account/);
  assert.doesNotMatch(JSON.stringify([s, m, g, w]), /NaN|undefined/);
});

test('no-grid business: outage fields ignored, still valid', async () => {
  const r = await h().predict({ ...base, grid_connected: false, outage_days_per_month: 20, grid_hours_per_day: 3 });
  assert.strictEqual(r.status, 200);
  assert.ok(Number.isFinite(r.body.access_probability));
});

test('GET /segments: ranked, filtered, empty filter', async () => {
  const all = (await h().segments({})).body;
  assert.ok(all.length > 5 && all[0].rank === 1);
  for (const k of ['id', 'rank', 'zone', 'sector', 'size', 'firms', 'access_rate', 'avg_efficiency', 'access_gap', 'priority_score']) assert.ok(k in all[0], k);
  assert.ok(all[0].priority_score >= all[all.length - 1].priority_score);
  const f = (await h().segments({ zone: 'North West', size: 'Solo' })).body;
  assert.ok(f.length > 0 && f.every((s) => s.zone === 'North West' && s.size === 'Solo') && f[0].rank === 1);
  assert.deepStrictEqual((await h().segments({ zone: 'North West', sector: 'Agricultural', size: 'Growing' })).body, []);
});

test('GET /zones', async () => {
  const z = (await h().zones()).body;
  assert.strictEqual(z.length, 3);
  assert.deepStrictEqual(Object.keys(z[0]).sort(), ['access_rate', 'avg_efficiency_score', 'firms', 'zone']);
});

test('GET /metrics: full contract, no raw rows anywhere', async () => {
  const m = (await h().metrics()).body;
  for (const k of ['target_name', 'target_definition', 'score_name', 'source', 'auc_mean', 'auc_by_zone', 'grouped_cv_auc', 'pr_auc', 'accuracy', 'majority_baseline', 'base_rate', 'n_total', 'n_positive', 'drivers', 'weak_model', 'trained_at', 'demo_data', 'limitations', 'attribution']) assert.ok(k in m, k);
  assert.strictEqual(m.score_name, 'Energy efficiency score (proxy)');
  assert.match(m.attribution, /doi:10.7910\/DVN\/GTNEJD/);
  assert.ok(m.limitations.length >= 9 && m.drivers[0].coef !== undefined);
  const dump = JSON.stringify([m, (await h().options()).body, (await h().segments({})).body, (await h().zones()).body]);
  assert.doesNotMatch(dump, /KD_87|eaid/);
});

test('synthetic store serves demo_data true', async () => {
  const hs = createHandlers(synthetic().store);
  assert.strictEqual((await hs.predict(base)).body.demo_data, true);
  assert.strictEqual((await hs.metrics()).body.demo_data, true);
  assert.strictEqual((await hs.predict(base)).demo, true);
});

test('missing model raises the setup message', async () => {
  const hn = createHandlers({ getModel: async () => null });
  await assert.rejects(hn.options(), /run setup first/);
});

// Optional: real HTTP through Express, only when dependencies are installed.
let express = true; try { require.resolve('express'); require.resolve('cors'); } catch (e) { express = false; }
test('Express app end to end (needs npm install)', { skip: !express && 'express not installed' }, async () => {
  const { createApp } = require('../src/app');
  const app = createApp(real().store, { corsOrigin: 'https://example.com' });
  const srv = await new Promise((r) => { const s = app.listen(0, () => r(s)); });
  const url = `http://127.0.0.1:${srv.address().port}`;
  try {
    const hres = await fetch(`${url}/health`);
    assert.strictEqual(hres.headers.get('x-powered-by'), null);
    assert.deepStrictEqual(await hres.json(), { status: 'ok' });
    const p = await fetch(`${url}/predict`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(strong) });
    assert.strictEqual(p.status, 200);
    const bad = await fetch(`${url}/predict`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({}) });
    assert.strictEqual(bad.status, 400); assert.ok((await bad.json()).fields.zone);
    const junk = await fetch(`${url}/predict`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{nope' });
    assert.strictEqual(junk.status, 400);
    const cors = await fetch(`${url}/health`, { headers: { origin: 'http://localhost:5173' } });
    assert.strictEqual(cors.headers.get('access-control-allow-origin'), 'http://localhost:5173');
    for (const path of ['/options', '/segments', '/zones', '/metrics']) assert.strictEqual((await fetch(url + path)).status, 200, path);
  } finally { srv.close(); }
});
