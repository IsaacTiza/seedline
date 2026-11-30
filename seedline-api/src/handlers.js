'use strict';
const { INPUTS, SIZE_BANDS } = require('./feature_config');
const { validate, predict, ValidationError } = require('./ml/predict');
const { filterAndRank } = require('./ml/segments');

// Framework-free handlers: each returns {status, body, demo}. app.js adapts them to Express.
function createHandlers(store, { logPredictions = false } = {}) {
  const need = async () => { const m = await store.getModel(); if (!m) throw new Error('No model found, run setup first.'); return m; };
  return {
    async health() { return { status: 200, body: { status: 'ok' } }; },

    async options() {
      const m = await need();
      const o = m.options;
      const allStates = [].concat(...Object.values(o.states)).sort();
      const features = INPUTS.map((f) => ({
        name: f.name, label: f.label, type: f.type,
        min: f.min ?? null, max: f.max ?? null, default: f.default ?? null,
        options: f.name === 'zone' ? o.zones : f.name === 'sector' ? o.sectors : f.name === 'state' ? allStates : f.options || null,
        help: f.help || '', required: !!f.required,
      }));
      return { status: 200, body: { zones: o.zones, states: o.states, sectors: o.sectors, size_bands: SIZE_BANDS, features }, demo: m.demo_data };
    },

    async predict(body) {
      const m = await need();
      let values;
      try { values = validate(body, m.options); } catch (e) {
        if (e instanceof ValidationError) return { status: 400, body: { error: 'Invalid input', fields: e.fields } };
        throw e;
      }
      const result = predict(m, values, await store.getZones());
      if (logPredictions) {
        try {
          await store.logPrediction({ input: values, access_probability: result.access_probability, resource_efficiency_score: result.resource_efficiency_score, segment: result.segment });
        } catch (e) { console.error('prediction log failed:', e.message); }
      }
      return { status: 200, body: result, demo: m.demo_data };
    },

    async segments(query = {}) {
      const m = await need();
      const s = (v) => (typeof v === 'string' && v.trim() ? v.trim() : undefined);
      const out = filterAndRank(await store.getSegments(), { zone: s(query.zone), sector: s(query.sector), size: s(query.size) });
      return { status: 200, body: out, demo: m.demo_data };
    },

    async zones() { const m = await need(); return { status: 200, body: await store.getZones(), demo: m.demo_data }; },

    async metrics() {
      const m = await need();
      const x = await store.getMetrics();
      if (!x) throw new Error('No metrics found, run setup first.');
      return { status: 200, body: x, demo: m.demo_data };
    },
  };
}
module.exports = { createHandlers };
