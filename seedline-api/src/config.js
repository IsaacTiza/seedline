'use strict';
const path = require('path');
const ROOT = path.join(__dirname, '..');
try { require('dotenv').config({ path: path.join(ROOT, '.env') }); } catch (e) { /* dotenv optional at test time */ }
const env = process.env;
module.exports = {
  root: ROOT,
  port: Number(env.PORT) || 3000,
  nodeEnv: env.NODE_ENV || 'development',
  mongoUri: env.MONGODB_URI || 'mongodb://127.0.0.1:27017',
  mongoDb: env.MONGODB_DB || 'seedline',
  corsOrigin: env.CORS_ORIGIN || '',
  logPredictions: env.LOG_PREDICTIONS === 'true',
  dataFile: env.DATA_FILE || 'data/clean_data.csv',
};
