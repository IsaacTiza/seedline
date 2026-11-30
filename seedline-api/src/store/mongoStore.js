'use strict';
const { MongoClient } = require('mongodb');

const redact = (uri) => String(uri).replace(/\/\/([^:/@]+):([^@]*)@/, '//$1:***@');

async function connect({ mongoUri, mongoDb }) {
  const client = new MongoClient(mongoUri, { serverSelectionTimeoutMS: 8000 });
  try {
    await client.connect();
    await client.db(mongoDb).command({ ping: 1 });
  } catch (e) {
    await client.close().catch(() => {});
    throw new Error([
      `Could not connect to MongoDB at ${redact(mongoUri)}`,
      '  - Check MONGODB_URI (is MongoDB running, are the user and password right?).',
      '  - If you use Atlas "mongodb+srv://" and the error mentions DNS / SRV / querySrv,',
      '    use the standard non-SRV connection string from Atlas (Connect > Drivers > older driver version) instead.',
      '  - Check the Atlas Network Access IP allowlist includes your current IP (or this host).',
      `  Original error: ${e.message}`,
    ].join('\n'));
  }
  return { client, db: client.db(mongoDb) };
}

async function ensureIndexes(db) {
  await db.collection('firms').createIndex({ zone: 1, sector: 1 });
  await db.collection('segments').createIndex({ zone: 1, sector: 1, size: 1 });
  await db.collection('zone_summary').createIndex({ zone: 1 }, { unique: true });
  await db.collection('predictions_log').createIndex({ timestamp: 1 }, { expireAfterSeconds: 30 * 24 * 3600 });
}

const strip = (d) => { if (!d) return null; const { _id, ...rest } = d; return rest; };

function createMongoStore(db) {
  let model = null;
  return {
    async getModel() {
      if (!model) model = strip(await db.collection('model').findOne({ _id: 'active' }));
      return model;
    },
    async getSegments() { return db.collection('segments').find({}, { projection: { _id: 0 } }).toArray(); },
    async getZones() { return db.collection('zone_summary').find({}, { projection: { _id: 0 } }).sort({ zone: 1 }).toArray(); },
    async getMetrics() { return strip(await db.collection('metrics').findOne({ _id: 'active' })); },
    async logPrediction(entry) { await db.collection('predictions_log').insertOne({ timestamp: new Date(), ...entry }); },
  };
}
module.exports = { connect, ensureIndexes, createMongoStore };
