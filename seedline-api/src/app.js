'use strict';
const express = require('express');
const cors = require('cors');
const { createHandlers } = require('./handlers');

function createApp(store, opts = {}) {
  const app = express();
  app.disable('x-powered-by');
  const origins = [...String(opts.corsOrigin || '').split(',').map((s) => s.trim()).filter(Boolean), 'http://localhost:5173'];
  app.use(cors({ origin: origins.includes('*') ? true : origins, exposedHeaders: ['X-Demo-Data'] }));
  app.use(express.json({ limit: '100kb' }));
  const h = createHandlers(store, { logPredictions: !!opts.logPredictions });
  const route = (fn) => async (req, res, next) => {
    try {
      const out = await fn(req);
      if (out.demo) res.set('X-Demo-Data', 'true');
      res.status(out.status).json(out.body);
    } catch (e) { next(e); }
  };
  app.get('/health', route(() => h.health()));
  app.get('/options', route(() => h.options()));
  app.post('/predict', route((req) => h.predict(req.body)));
  app.get('/segments', route((req) => h.segments(req.query)));
  app.get('/zones', route(() => h.zones()));
  app.get('/metrics', route(() => h.metrics()));
  app.use((req, res) => res.status(404).json({ error: 'Not found' }));
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON body', fields: {} });
    if (err.type === 'entity.too.large') return res.status(400).json({ error: 'Request body too large (max 100kb)', fields: {} });
    console.error(err);
    return res.status(500).json({ error: 'Internal server error' });
  });
  return app;
}
module.exports = { createApp };
