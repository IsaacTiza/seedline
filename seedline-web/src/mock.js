// Mock data matching API contract v3 (PeopleSuN Nigeria, 3 zones). Deterministic, no network.
// Only used when VITE_USE_MOCK=true. Every mock response is demo data.
const ZONES = ['North Central', 'North West', 'South South'];
const STATES = {
  'North West': ['Kaduna', 'Kano', 'Katsina', 'Zamfara'],
  'North Central': ['Federal Capital Territory', 'Kogi', 'Nassarawa', 'Niger'],
  'South South': ['Akwa Ibom', 'Delta', 'Edo', 'Rivers'],
};
const SECTORS = ['Food', 'Retail', 'Trades', 'Digital', 'Agricultural', 'Other / multiple', 'Unspecified'];
const SIZES = ['Solo', 'Small', 'Growing'];
const EDU = ['Primary or other', 'Secondary or vocational', 'Tertiary'];
const num = (name, label, min, max, def, help, required = true) => ({ name, label, type: 'number', min, max, default: def, options: null, help, required });
const bool = (name, label, def) => ({ name, label, type: 'boolean', min: null, max: null, default: def, options: null, help: '', required: false });
const FEATURES = [
  { name: 'zone', label: 'Geopolitical zone', type: 'select', min: null, max: null, default: null, options: ZONES, help: 'Where the business operates.', required: true },
  { name: 'state', label: 'State', type: 'select', min: null, max: null, default: null, options: [].concat(...Object.values(STATES)), help: 'Optional. Must belong to the chosen zone.', required: false },
  { name: 'sector', label: 'Business sector', type: 'select', min: null, max: null, default: null, options: SECTORS, help: 'Main line of business.', required: true },
  num('firm_age', 'Years in business', 0, 60, 5, 'Whole years since the business opened.'),
  num('employees', 'Employees (excluding owner)', 0, 100, 1, 'Full-time employees, not counting the owner.'),
  num('owner_age', 'Owner age', 16, 90, 38, 'Years.'),
  num('owner_experience_years', 'Owner business experience (years)', 0, 70, 8, 'Years running or working in this kind of business.'),
  bool('owner_female', 'Owner is female', false),
  { name: 'owner_education', label: 'Owner education', type: 'select', min: null, max: null, default: 'Secondary or vocational', options: EDU, help: 'Highest level completed.', required: true },
  num('asset_value_ngn', 'Approximate value of all assets (NGN)', 0, 5e9, 500000, 'Equipment, stock and premises.'),
  num('monthly_salary_bill_ngn', 'Monthly salary bill incl. owner (NGN)', 0, 5e8, 100000, 'Total monthly pay, owner included.'),
  num('premises_length_m', 'Premises length (metres)', 0.5, 500, 5, 'Length of the shop or workshop.'),
  num('premises_width_m', 'Premises width (metres)', 0.5, 500, 4, 'Width of the shop or workshop.'),
  num('n_appliances', 'Appliances in use', 0, 30, 4, 'Count of common appliances.'),
  bool('high_power_machinery', 'Uses high-power machinery', false),
  bool('grid_connected', 'Uses the national grid', true),
  bool('generator_use', 'Uses a generator', false),
  bool('solar_use', 'Uses solar power', false),
  num('outage_days_per_month', 'Power outage days per month', 0, 31, 10, 'Only if on the grid. Leave blank if unknown.', false),
  num('grid_hours_per_day', 'Grid supply hours per day', 0, 24, 12, 'Only if on the grid. Leave blank if unknown.', false),
  num('monthly_energy_spend_ngn', 'Monthly energy spend (NGN)', 0, 5e8, 30000, 'All energy combined.'),
];

const ZF = { 'North Central': { n: 375, a: 0.616, e: 55 }, 'North West': { n: 372, a: 0.449, e: 51.7 }, 'South South': { n: 375, a: 0.707, e: 37.2 } };
const SF = { Food: 0.34, Retail: 0.16, Trades: 0.27, Digital: 0.07, Agricultural: 0.02, 'Other / multiple': 0.03, Unspecified: 0.11 };
const ZS = { Solo: 0.3, Small: 0.45, Growing: 0.25 };
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const r = (x, d = 3) => Math.round(x * 10 ** d) / 10 ** d;
const noise = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return ((h >>> 0) % 1000) / 1000; };

const ALL = [];
for (const zone of ZONES) for (const sector of SECTORS) for (const size of SIZES) {
  const id = `${zone}|${sector}|${size}`;
  const firms = Math.round(ZF[zone].n * SF[sector] * ZS[size] * (0.8 + noise(id + 'f') * 0.4));
  if (firms < 8) continue;
  const access_rate = r(clamp(ZF[zone].a + (size === 'Growing' ? 0.12 : size === 'Solo' ? -0.1 : 0) + (noise(id + 'c') - 0.5) * 0.14, 0.08, 0.95), 4);
  const avg_efficiency = r(clamp(ZF[zone].e + (size === 'Solo' ? 6 : -3) + (noise(id + 'e') - 0.5) * 12, 15, 90), 2);
  const access_gap = r(1 - access_rate, 4);
  ALL.push({ id: id.toLowerCase().replace(/[^a-z0-9]+/g, '-'), zone, sector, size, firms, access_rate, avg_efficiency, access_gap, priority_score: r((access_gap * avg_efficiency) / 100, 4) });
}

export const mockOptions = () => ({ zones: ZONES, states: STATES, sectors: SECTORS, size_bands: SIZES, features: FEATURES });

export function mockSegments(p = {}) {
  return ALL.filter((s) => (!p.zone || s.zone === p.zone) && (!p.sector || s.sector === p.sector) && (!p.size || s.size === p.size))
    .sort((a, b) => b.priority_score - a.priority_score)
    .map((s, i) => ({ ...s, rank: i + 1 }));
}

export function mockZones() {
  return ZONES.map((z) => ({ zone: z, firms: ZF[z].n, access_rate: ZF[z].a, avg_efficiency_score: ZF[z].e }));
}

const BASE = 0.591;
export function mockPredict(b) {
  const edu = b.owner_education === 'Tertiary' ? 0.95 : b.owner_education === 'Secondary or vocational' ? 0.5 : 0;
  const parts = [
    ['owner_education', 'Owner education', edu - 0.5],
    ['asset_value_ngn', 'Value of business assets', 0.3 * (Math.log10(Math.max(b.asset_value_ngn, 1000)) - 5.6)],
    ['monthly_salary_bill_ngn', 'Monthly salary bill', 0.2 * (Math.log10(b.monthly_salary_bill_ngn + 1) - 5)],
    ['employees', 'Number of employees', 0.12 * (Math.min(b.employees, 10) - 2)],
    ['n_appliances', 'Number of appliances in use', 0.08 * (b.n_appliances - 4)],
    ['generator_use', 'Uses a generator', b.generator_use ? -0.25 : 0.1],
    ['owner_age', 'Owner age', -0.01 * (b.owner_age - 38)],
  ];
  const z = 0.4 + parts.reduce((a, p) => a + p[2], 0);
  const access = 1 / (1 + Math.exp(-z));
  const spendPerWorker = b.monthly_energy_spend_ngn / 410 / (b.employees + 1);
  const outage = b.grid_connected === false || b.outage_days_per_month == null ? 15 : b.outage_days_per_month;
  const eff = clamp(100 * (0.5 * (1 - clamp(Math.log10(spendPerWorker + 1) / 2.6, 0, 1)) + 0.25 * (b.generator_use ? 0 : 1) + 0.25 * (1 - outage / 30)), 3, 98);
  const ready = access >= BASE, green = eff >= 60;
  const segment = ready && green ? 'Ready+Green' : ready ? 'Ready' : green ? 'Green-not-bankable' : 'Needs support';
  const PRODUCT = { 'Ready+Green': 'Green Loan', Ready: 'Efficiency Coaching', 'Green-not-bankable': 'Account Onboarding', 'Needs support': 'Starter Account + Efficiency Coaching' };
  const zs = mockZones().find((x) => x.zone === b.zone);
  return {
    access_probability: r(access, 4),
    resource_efficiency_score: r(eff, 1),
    segment,
    top_drivers: parts.map(([feature, label, v]) => ({ feature, label, direction: v >= 0 ? 'up' : 'down', impact: r(Math.abs(v), 3) })).sort((x, y) => y.impact - x.impact).slice(0, 5),
    recommended_product: { name: PRODUCT[segment], reason: `Estimated chance of holding a formal bank account is ${Math.round(access * 100)}% (typical business in the data: 59%); energy efficiency score (proxy) ${Math.round(eff)}/100 (green threshold 60). Demo mock.` },
    peer: { zone_avg_access: zs ? zs.access_rate : null, zone_avg_efficiency: zs ? zs.avg_efficiency_score : null },
    demo_data: true,
  };
}

export const mockMetrics = () => ({
  target_name: 'Formal finance access (bank account)',
  target_definition: 'The business has a bank account at a formal financial institution (survey question q214). This is not a loan or credit measure.',
  score_name: 'Energy efficiency score (proxy)',
  source: 'mock',
  auc_mean: 0.687,
  auc_by_zone: { 'North Central': 0.721, 'North West': 0.651, 'South South': 0.688 },
  grouped_cv_auc: 0.71, pr_auc: 0.765, accuracy: 0.663, majority_baseline: 0.591, base_rate: 0.591,
  n_total: 1122, n_positive: 663,
  drivers: [
    { feature: 'owner_tertiary_edu', label: 'Owner has tertiary education', coef: 0.95 },
    { feature: 'owner_secondary_edu', label: 'Owner has secondary or vocational education', coef: 0.51 },
    { feature: 'energy_spend_per_worker_usd', label: 'Energy spend per worker', coef: 0.47 },
    { feature: 'generator_use', label: 'Uses a generator', coef: -0.26 },
  ],
  weak_model: false,
  trained_at: '2026-11-30T00:00:00Z',
  demo_data: true,
  limitations: ['Demo mock data. Start the API and set VITE_USE_MOCK=false for real figures.'],
  attribution: 'Pelz, Chinichian, Neyrand & Blechinger (2023), Scientific Data 10:273, CC BY 4.0, doi:10.7910/DVN/GTNEJD',
});
