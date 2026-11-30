'use strict';
const path = require('path');
const { loadCsvFile } = require('../src/data/loadCsv');
const { buildArtifacts } = require('../src/ml/pipeline');
const { createMemoryStore } = require('../src/store/memoryStore');
const { generate } = require('../scripts/make_synthetic');

let cache;
function real() {
  if (!cache) {
    const { rows } = loadCsvFile(path.join(__dirname, '..', 'data', 'clean_data.csv'));
    const art = buildArtifacts(rows, 'peoplesun');
    cache = { rows, art, store: createMemoryStore(art) };
  }
  return cache;
}
let synth;
function synthetic() {
  if (!synth) { const rows = generate(); const art = buildArtifacts(rows, 'synthetic'); synth = { rows, art, store: createMemoryStore(art) }; }
  return synth;
}
const base = {
  zone: 'North Central', state: 'Kogi', sector: 'Trades', firm_age: 5, employees: 2, owner_age: 40, owner_experience_years: 10,
  owner_female: false, owner_education: 'Secondary or vocational', asset_value_ngn: 800000, monthly_salary_bill_ngn: 120000,
  premises_length_m: 6, premises_width_m: 5, n_appliances: 5, high_power_machinery: false, grid_connected: true, generator_use: false,
  solar_use: false, outage_days_per_month: 8, grid_hours_per_day: 14, monthly_energy_spend_ngn: 20000,
};
// Three example businesses.
const strong = { ...base, sector: 'Digital', firm_age: 12, employees: 6, owner_education: 'Tertiary', asset_value_ngn: 20000000, monthly_salary_bill_ngn: 900000, premises_length_m: 15, premises_width_m: 10, n_appliances: 9, high_power_machinery: true, outage_days_per_month: 2, grid_hours_per_day: 20, monthly_energy_spend_ngn: 15000 };
const weak = { ...base, zone: 'North West', state: 'Kano', sector: 'Food', firm_age: 1, employees: 0, owner_age: 24, owner_experience_years: 2, owner_female: true, owner_education: 'Primary or other', asset_value_ngn: 40000, monthly_salary_bill_ngn: 10000, premises_length_m: 2, premises_width_m: 2, n_appliances: 2, generator_use: true, outage_days_per_month: 25, grid_hours_per_day: 4, monthly_energy_spend_ngn: 90000 };
const mixed = { ...base, sector: 'Retail', employees: 1, asset_value_ngn: 300000, generator_use: true, outage_days_per_month: 15, monthly_energy_spend_ngn: 30000 };
module.exports = { real, synthetic, base, strong, weak, mixed };
// Efficient but unlikely to hold a bank account: tiny, no generator, little energy spend.
module.exports.greenNotBankable = { ...base, zone: 'North West', state: 'Kano', sector: 'Food', firm_age: 1, employees: 0, owner_age: 24, owner_experience_years: 2, owner_female: true, owner_education: 'Primary or other', asset_value_ngn: 40000, monthly_salary_bill_ngn: 10000, premises_length_m: 2, premises_width_m: 2, n_appliances: 2, generator_use: false, outage_days_per_month: 1, grid_hours_per_day: 20, monthly_energy_spend_ngn: 1000 };
