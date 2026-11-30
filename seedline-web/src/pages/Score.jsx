import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { getOptions, predict } from '../api.js';
import { useAsync } from '../useAsync.js';
import { C } from '../theme.js';
import KpiStrip from '../components/KpiStrip.jsx';
import Tag from '../components/Tag.jsx';
import Modal from '../components/Modal.jsx';
import { CardSkeleton } from '../components/Skeleton.jsx';
import { ErrorState, EmptyState } from '../components/ErrorState.jsx';

// The form is built from GET /options `features`, so labels, ranges and defaults come from the backend.
const GROUPS = [
  { title: 'Location and sector', names: ['zone', 'state', 'sector'] },
  { title: 'Owner', names: ['owner_age', 'owner_experience_years', 'owner_education', 'owner_female'] },
  { title: 'Business', names: ['firm_age', 'employees', 'asset_value_ngn', 'monthly_salary_bill_ngn', 'premises_length_m', 'premises_width_m'] },
  { title: 'Energy and equipment', names: ['n_appliances', 'high_power_machinery', 'grid_connected', 'generator_use', 'solar_use', 'outage_days_per_month', 'grid_hours_per_day', 'monthly_energy_spend_ngn'] },
];
const GRID_ONLY = ['outage_days_per_month', 'grid_hours_per_day'];
// Plausible example firm used by the "example" buttons; any missing field falls back to the backend default.
const EXAMPLE = {
  zone: 'North Central', state: 'Kogi', sector: 'Trades', firm_age: 8, employees: 3, owner_age: 41, owner_experience_years: 12,
  owner_education: 'Secondary or vocational', asset_value_ngn: 1500000, monthly_salary_bill_ngn: 180000, premises_length_m: 6, premises_width_m: 5,
  n_appliances: 6, outage_days_per_month: 8, grid_hours_per_day: 14, monthly_energy_spend_ngn: 25000,
};

const pc = (v) => (Number.isFinite(v) ? `${Math.round(v * 100)}%` : 'n/a');
const isBlank = (v) => v === undefined || v === null || String(v).trim() === '';

function Field({ id, label, help, error, children }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children}
      {help && !error && <p className="muted small" id={`${id}-help`}>{help}</p>}
      {error && <p className="err" id={`${id}-err`} role="alert">{error}</p>}
    </div>
  );
}

function Toggle({ id, label, checked, onChange }) {
  return (
    <label className="toggle" htmlFor={id}>
      <input id={id} type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="track" />
      <span>{label}</span>
    </label>
  );
}

export default function Score() {
  const opts = useAsync(getOptions, []);
  const [f, setF] = useState({});
  const [touched, setTouched] = useState({});
  const [serverErr, setServerErr] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [res, setRes] = useState({ status: 'idle' });
  const [how, setHow] = useState(false);

  const features = (opts.data && opts.data.features) || [];
  const byName = useMemo(() => Object.fromEntries(features.map((x) => [x.name, x])), [features]);
  const val = (k) => {
    if (f[k] !== undefined) return f[k];
    return byName[k] && byName[k].type === 'boolean' ? byName[k].default === true : '';
  };
  const gridOn = val('grid_connected') === true || !byName.grid_connected;
  const visible = (k) => !(GRID_ONLY.includes(k) && !gridOn);

  const statesFor = (zone) => (opts.data && opts.data.states && opts.data.states[zone]) || [];
  const optionsFor = (x) => (x.name === 'state' ? statesFor(val('zone')) : x.options || []);

  const errors = useMemo(() => {
    const e = {};
    for (const x of features) {
      if (!visible(x.name) || x.type === 'boolean') continue;
      const v = val(x.name);
      if (isBlank(v)) { if (x.required) e[x.name] = x.type === 'select' ? `Choose ${x.label.toLowerCase()}.` : 'Enter a number.'; continue; }
      if (x.type === 'number') {
        const n = Number(v);
        if (!Number.isFinite(n)) e[x.name] = 'Enter a valid number.';
        else if (['firm_age', 'employees', 'owner_age', 'owner_experience_years', 'n_appliances'].includes(x.name) && !Number.isInteger(n)) e[x.name] = 'Use a whole number.';
        else if ((x.min !== null && n < x.min) || (x.max !== null && n > x.max)) e[x.name] = `Enter a value from ${x.min.toLocaleString()} to ${x.max.toLocaleString()}.`;
      }
    }
    if (!e.owner_age && !e.owner_experience_years && !isBlank(f.owner_age) && !isBlank(f.owner_experience_years) && Number(f.owner_experience_years) > Number(f.owner_age)) {
      e.owner_experience_years = "Experience cannot be more than the owner's age.";
    }
    return e;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [f, features, gridOn]);

  const set = (k, v) => {
    setF((p) => ({ ...p, [k]: v, ...(k === 'zone' ? { state: '' } : {}) }));
    setServerErr((p) => { const n = { ...p }; delete n[k]; if (k === 'zone') delete n.state; return n; });
  };
  const show = (k) => serverErr[k] || ((submitted || touched[k]) ? errors[k] : undefined);
  const blur = (k) => () => setTouched((t) => ({ ...t, [k]: true }));
  const loading = res.status === 'loading';

  useEffect(() => {
    if (res.status === 'loading') {
      const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const main = document.getElementById('main');
      const target = document.getElementById('result');
      if (main && target) {
        const top = main.scrollTop + target.getBoundingClientRect().top - main.getBoundingClientRect().top - 8;
        main.scrollTo({ top: Math.max(0, top), behavior: calm ? 'auto' : 'smooth' });
      }
    }
  }, [res.status]);

  async function run(e) {
    if (e) e.preventDefault();
    setSubmitted(true);
    const keys = Object.keys(errors);
    if (keys.length) { document.getElementById(`f-${keys[0]}`)?.focus(); return; }
    setRes({ status: 'loading' });
    setServerErr({});
    try {
      const body = {};
      for (const x of features) {
        if (!visible(x.name)) continue;
        const v = val(x.name);
        if (x.type === 'boolean') body[x.name] = v === true;
        else if (!isBlank(v)) body[x.name] = x.type === 'number' ? Number(v) : v;
      }
      setRes({ status: 'ok', data: await predict(body) });
    } catch (err) {
      if (err.fields) { // HTTP 400: show each message on its field
        setServerErr(err.fields);
        const first = Object.keys(err.fields).find((k) => byName[k]);
        if (first) document.getElementById(`f-${first}`)?.focus();
        setRes({ status: 'error', error: 'Some answers need fixing. See the highlighted fields.' });
      } else setRes({ status: 'error', error: err.message });
    }
  }

  const fill = () => {
    if (!opts.data) return;
    const ex = {};
    for (const x of features) {
      const v = EXAMPLE[x.name] !== undefined ? EXAMPLE[x.name] : x.default;
      if (v === null || v === undefined) continue;
      ex[x.name] = x.type === 'number' ? String(v) : v;
    }
    if (!(opts.data.zones || []).includes(ex.zone)) { ex.zone = opts.data.zones[0]; ex.state = ''; }
    else if (!statesFor(ex.zone).includes(ex.state)) ex.state = '';
    if (!(opts.data.sectors || []).includes(ex.sector)) ex.sector = opts.data.sectors[0];
    setF(ex); setTouched({}); setSubmitted(false); setServerErr({});
  };

  const control = (x) => {
    const k = x.name, id = `f-${k}`, err = show(k);
    const aria = { 'aria-invalid': !!err, 'aria-describedby': err ? `${id}-err` : x.help ? `${id}-help` : undefined };
    if (x.type === 'boolean') {
      return <Toggle key={k} id={id} label={x.label} checked={val(k) === true} onChange={(v) => set(k, v)} />;
    }
    if (x.type === 'select') {
      const list = optionsFor(x);
      const noZone = k === 'state' && !val('zone');
      return (
        <Field key={k} id={id} label={x.required ? x.label : `${x.label} (optional)`} help={x.help} error={err}>
          <select id={id} className="input" value={val(k)} disabled={noZone} onChange={(e) => set(k, e.target.value)} onBlur={blur(k)} {...aria}>
            <option value="">{noZone ? 'Choose a zone first' : x.required ? `Select ${x.label.toLowerCase()}` : 'Not specified'}</option>
            {list.map((o) => <option key={o} value={o}>{o}</option>)}
          </select>
        </Field>
      );
    }
    return (
      <Field key={k} id={id} label={x.required ? x.label : `${x.label} (optional)`} help={x.help} error={err}>
        <input id={id} className="input" type="number" inputMode="decimal" step="any" value={val(k)} onChange={(e) => set(k, e.target.value)} onBlur={blur(k)} {...aria} />
      </Field>
    );
  };

  let form;
  if (opts.loading) form = <div className="card"><CardSkeleton lines={9} /></div>;
  else if (opts.error) form = <ErrorState message={opts.error.message} onRetry={opts.reload} />;
  else {
    const grouped = new Set(GROUPS.flatMap((g) => g.names));
    const extra = features.filter((x) => !grouped.has(x.name)).map((x) => x.name); // new backend fields still render
    const groups = GROUPS.map((g, i) => ({ ...g, names: i === GROUPS.length - 1 ? [...g.names, ...extra] : g.names }));
    form = (
      <form className="card form" onSubmit={run} noValidate aria-busy={loading}>
        <h2>Business details</h2>
        <div className="fgroups">
        {groups.map((g) => {
          const items = g.names.map((n) => byName[n]).filter((x) => x && visible(x.name));
          const fields = items.filter((x) => x.type !== 'boolean'), toggles = items.filter((x) => x.type === 'boolean');
          if (!items.length) return null;
          return (
            <fieldset key={g.title} className="fgroup">
              <legend className="muted small" style={{ padding: 0, marginBottom: 8, fontWeight: 600 }}>{g.title}</legend>
              {fields.length > 0 && <div className="form-grid">{fields.map(control)}</div>}
              {toggles.length > 0 && <div className="toggles" style={{ marginTop: fields.length ? 12 : 0 }}>{toggles.map(control)}</div>}
            </fieldset>
          );
        })}
        </div>
        <div className="form-foot">
          <button type="submit" className="btn btn-primary" disabled={loading}>{loading ? 'Scoring...' : 'Score business'}</button>
          <button type="button" className="btn btn-quiet" onClick={fill} disabled={loading}>Fill with example firm</button>
        </div>
      </form>
    );
  }

  let result;
  if (res.status === 'idle') {
    result = (
      <EmptyState
        title="Score a business"
        text="Enter the business details and press Score business. You get its likelihood of holding a formal bank account, an energy efficiency score (proxy) and a product to offer."
      />
    );
  } else if (loading) {
    result = (
      <div className="result-grid">
        <div className="card"><CardSkeleton lines={4} /></div>
        <div className="stack">
          <div className="card"><CardSkeleton lines={2} /></div>
          <div className="card"><CardSkeleton lines={5} /></div>
        </div>
      </div>
    );
  } else if (res.status === 'error') {
    result = <ErrorState message={res.error} onRetry={() => run()} />;
  } else {
    const d = res.data;
    const peer = d.peer || {};
    const prod = d.recommended_product || {};
    const drivers = d.top_drivers || [];
    const max = Math.max(...drivers.map((x) => Math.abs(x.impact)), 0.0001);
    const eff = Number(d.resource_efficiency_score);
    const pe = Number(peer.zone_avg_efficiency);
    result = (
      <div className="result-grid">
        <section className="card hero">
          <p className="muted">Likelihood of a formal bank account</p>
          <div className="hero-num">{Math.round(d.access_probability * 100)}<span>%</span></div>
          <div><Tag segment={d.segment} /></div>
          <h2 className="hero-title">Recommended: {prod.name}</h2>
          <p className="hero-sub">{prod.reason}</p>
          <div><button type="button" className="btn-pill" onClick={() => setHow(true)}>How is this calculated?</button></div>
        </section>
        <div className="stack">
        <KpiStrip
          items={[
            { label: 'Bank-account likelihood', value: pc(d.access_probability), pct: d.access_probability },
            { label: 'Energy efficiency (proxy)', value: Number.isFinite(eff) ? Math.round(eff) : 'n/a', sub: 'out of 100', pct: eff / 100 },
            { label: 'Segment', value: d.segment, text: true, pct: 1 },
            { label: 'Zone average', value: pc(peer.zone_avg_access), sub: `${val('zone') || 'Zone'}, efficiency ${Number.isFinite(pe) ? Math.round(pe) : 'n/a'}/100`, pct: peer.zone_avg_access },
          ]}
        />
        <section className="card">
          <div className="card-head"><h2>What moved this score</h2></div>
          {drivers.length === 0 ? (
            <p className="muted">The model returned no drivers for this business.</p>
          ) : (
            <ul className="drv-list">
              {drivers.map((x) => (
                <li className="drv" key={x.feature}>
                  <span className={`arrow ${x.direction}`} aria-hidden="true">{x.direction === 'up' ? '▲' : '▼'}</span>
                  <span className="ellipsis" title={x.label}>
                    {x.label}<span className="sr">{x.direction === 'up' ? ' raises' : ' lowers'} likelihood</span>
                  </span>
                  <span className="bar"><i style={{ width: `${(Math.abs(x.impact) / max) * 100}%`, '--c': x.direction === 'up' ? C.lime : C.orange }} /></span>
                </li>
              ))}
            </ul>
          )}
        </section>
        </div>
      </div>
    );
  }

  return (
    <div className="stack">
      {form}
      <div id="result" className="stack">
        {result}
        <p className="footnote">Based on a 2021 survey of Nigerian small businesses. Bank-account access is a proxy for finance readiness, not a loan decision.</p>
      </div>
      {how && (
        <Modal title="How is this calculated?" onClose={() => setHow(false)}>
          <h3>Bank-account likelihood</h3>
          <p className="muted">A statistical model trained on the PeopleSuN 2021 Nigeria enterprise survey weighs each answer you gave. The result is the estimated chance that a similar business holds a bank account at a formal institution. It is not a loan or credit score.</p>
          <h3>Energy efficiency score (proxy)</h3>
          <p className="muted">A 0 to 100 score built from energy spend per worker, generator use and power outage days. Higher means less energy waste. It partly reflects business scale.</p>
          <h3>Segment and product</h3>
          <p className="muted">A business is bankable when its likelihood is at or above the survey average (59%), and green when its efficiency score is 60 or more. The segment combines the two and the recommended product follows from it.</p>
          <h3>Drivers</h3>
          <p className="muted">The drivers list shows which answers pushed the likelihood up or down the most.</p>
          <h3>Limits</h3>
          <p className="muted">Results show correlation, not causation, and are not for real lending decisions. See the <Link to="/transparency" onClick={() => setHow(false)}>Transparency page</Link> for accuracy figures and data sources.</p>
          <div className="modal-actions"><button type="button" className="btn btn-primary" onClick={() => setHow(false)}>Close</button></div>
        </Modal>
      )}
    </div>
  );
}
