'use strict';
// Same interface as the Mongo store; no database needed (tests, local demos).
function createMemoryStore({ model, metrics, segments, zoneSummary }) {
  const logs = [];
  return {
    logs,
    async getModel() { return model; },
    async getSegments() { return segments.map((s) => ({ ...s })); },
    async getZones() { return zoneSummary.map((z) => ({ ...z })); },
    async getMetrics() { return metrics; },
    async logPrediction(entry) { logs.push({ timestamp: new Date(), ...entry }); },
  };
}
module.exports = { createMemoryStore };
