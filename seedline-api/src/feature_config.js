'use strict';
// ONE source of truth: model columns, form inputs, labels, ranges, transforms.
const NGN_PER_USD = 410;
const GREEN_SCORE = 60;

const SECTORS = ['Food', 'Retail', 'Trades', 'Digital', 'Agricultural', 'Other / multiple', 'Unspecified'];
const EDUCATION = ['Primary or other', 'Secondary or vocational', 'Tertiary'];
const SIZE_BANDS = ['Solo', 'Small', 'Growing'];
const sizeBand = (employees) => (employees <= 0 ? 'Solo' : employees <= 2 ? 'Small' : 'Growing');

// Numeric/binary model columns (sector one-hot columns are added by sectorColumns()).
// fill: 'median' = median-fill from training data. log1p: applied after fill, before standardising.
const COLUMNS = [
  { name: 'firm_age', label: 'Years in business' },
  { name: 'employees', label: 'Number of employees', fill: 'median' },
  { name: 'owner_female', label: 'Female owner', fill: 'median' },
  { name: 'owner_age', label: 'Owner age' },
  { name: 'owner_experience_years', label: 'Owner business experience' },
  { name: 'owner_tertiary_edu', label: 'Owner has tertiary education' },
  { name: 'owner_secondary_edu', label: 'Owner has secondary or vocational education' },
  { name: 'log_assets', label: 'Value of business assets' },
  { name: 'log_wage_bill', label: 'Monthly salary bill' },
  { name: 'log_premises_m2', label: 'Size of premises' },
  { name: 'grid_connected', label: 'Connected to the national grid' },
  { name: 'generator_use', label: 'Uses a generator' },
  { name: 'solar_use', label: 'Uses solar power' },
  { name: 'no_grid_outage_data', label: 'No grid supply (no outage data)' },
  { name: 'outage_days_per_month', label: 'Power outage days per month', fill: 'median' },
  { name: 'grid_hours_per_day', label: 'Grid supply hours per day', fill: 'median' },
  { name: 'n_appliances', label: 'Number of appliances in use' },
  { name: 'high_power_machinery', label: 'Uses high-power machinery' },
  { name: 'energy_spend_per_worker_usd', label: 'Energy spend per worker', fill: 'median', log1p: true },
];
const sectorColumn = (s) => `sector=${s}`;
const sectorColumns = (sectors) => sectors.map((s) => ({ name: sectorColumn(s), label: `Sector: ${s}`, sector: s }));
const allColumns = (sectors) => [...COLUMNS, ...sectorColumns(sectors)];

// Form inputs accepted by POST /predict (also served by GET /options as `features`).
const INPUTS = [
  { name: 'zone', label: 'Geopolitical zone', type: 'select', required: true, help: 'Where the business operates.' },
  { name: 'state', label: 'State', type: 'select', required: false, help: 'Optional. Must belong to the chosen zone.' },
  { name: 'sector', label: 'Business sector', type: 'select', required: true, help: 'Main line of business.' },
  { name: 'firm_age', label: 'Years in business', type: 'number', min: 0, max: 60, default: 5, integer: true, required: true, help: 'Whole years since the business opened.' },
  { name: 'employees', label: 'Employees (excluding owner)', type: 'number', min: 0, max: 100, default: 1, integer: true, required: true, help: 'Full-time employees, not counting the owner.' },
  { name: 'owner_age', label: 'Owner age', type: 'number', min: 16, max: 90, default: 38, integer: true, required: true, help: 'Years.' },
  { name: 'owner_experience_years', label: 'Owner business experience (years)', type: 'number', min: 0, max: 70, default: 8, integer: true, required: true, help: 'Years running or working in this kind of business.' },
  { name: 'owner_female', label: 'Owner is female', type: 'boolean', default: false, required: false, help: '' },
  { name: 'owner_education', label: 'Owner education', type: 'select', options: EDUCATION, default: 'Secondary or vocational', required: true, help: 'Highest level completed.' },
  { name: 'asset_value_ngn', label: 'Approximate value of all assets (NGN)', type: 'number', min: 0, max: 5e9, default: 500000, required: true, help: 'Equipment, stock and premises. Values under 1,000 are treated as 1,000.' },
  { name: 'monthly_salary_bill_ngn', label: 'Monthly salary bill incl. owner (NGN)', type: 'number', min: 0, max: 5e8, default: 100000, required: true, help: 'Total monthly pay, owner included.' },
  { name: 'premises_length_m', label: 'Premises length (metres)', type: 'number', min: 0.5, max: 500, default: 5, required: true, help: 'Length of the shop or workshop.' },
  { name: 'premises_width_m', label: 'Premises width (metres)', type: 'number', min: 0.5, max: 500, default: 4, required: true, help: 'Width of the shop or workshop.' },
  { name: 'n_appliances', label: 'Appliances in use', type: 'number', min: 0, max: 30, default: 4, integer: true, required: true, help: 'Count of common appliances (fans, fridges, lights, machines).' },
  { name: 'high_power_machinery', label: 'Uses high-power machinery', type: 'boolean', default: false, required: false, help: 'For example welding, milling or large refrigeration.' },
  { name: 'grid_connected', label: 'Uses the national grid', type: 'boolean', default: true, required: false, help: '' },
  { name: 'generator_use', label: 'Uses a generator', type: 'boolean', default: false, required: false, help: '' },
  { name: 'solar_use', label: 'Uses solar power', type: 'boolean', default: false, required: false, help: '' },
  { name: 'outage_days_per_month', label: 'Power outage days per month', type: 'number', min: 0, max: 31, default: 10, required: false, help: 'Only if on the grid. Leave blank if unknown.' },
  { name: 'grid_hours_per_day', label: 'Grid supply hours per day', type: 'number', min: 0, max: 24, default: 12, required: false, help: 'Only if on the grid. Leave blank if unknown.' },
  { name: 'monthly_energy_spend_ngn', label: 'Monthly energy spend (NGN)', type: 'number', min: 0, max: 5e8, default: 30000, required: true, help: 'Grid bills, generator fuel, solar, all energy combined.' },
];

module.exports = { NGN_PER_USD, GREEN_SCORE, SECTORS, EDUCATION, SIZE_BANDS, sizeBand, COLUMNS, sectorColumn, sectorColumns, allColumns, INPUTS };
