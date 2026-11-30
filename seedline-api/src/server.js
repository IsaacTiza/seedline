'use strict';
const config = require('./config');
const { connect, createMongoStore } = require('./store/mongoStore');
const { createApp } = require('./app');

async function main() {
  let conn;
  try { conn = await connect(config); } catch (e) { console.error(e.message); process.exit(1); }
  const store = createMongoStore(conn.db);
  const model = await store.getModel();
  if (!model) { console.error('No model found, run setup first.'); await conn.client.close(); process.exit(1); }
  const app = createApp(store, { corsOrigin: config.corsOrigin, logPredictions: config.logPredictions });
  const server = app.listen(config.port, () => {
    console.log(`Seedline API listening on port ${config.port} (${config.nodeEnv})`);
    console.log(`Model: ${model.source} data, trained ${model.trained_at}${model.demo_data ? '  [DEMO DATA]' : ''}`);
  });
  const stop = () => server.close(() => conn.client.close().finally(() => process.exit(0)));
  process.on('SIGINT', stop); process.on('SIGTERM', stop);
}
main().catch((e) => { console.error(e); process.exit(1); });
