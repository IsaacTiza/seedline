import { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { getZones, getOptions, getSegments } from '../api.js';
import { useAsync } from '../useAsync.js';
import { C } from '../theme.js';
import KpiStrip from '../components/KpiStrip.jsx';
import Meter from '../components/Meter.jsx';
import Modal from '../components/Modal.jsx';
import Skeleton, { CardSkeleton } from '../components/Skeleton.jsx';
import { ErrorState, EmptyState } from '../components/ErrorState.jsx';

const pc = (v) => `${Math.round(v * 100)}%`;
const segName = (s) => `${s.sector} in ${s.zone}`;
const TIP = {
  contentStyle: { background: C.row, border: '1px solid rgba(255,255,255,.18)', borderRadius: 12, color: C.text },
  labelStyle: { color: C.text },
  itemStyle: { color: C.text },
  cursor: { fill: 'rgba(255,255,255,.05)' },
};

export default function Lender() {
  const opts = useAsync(getOptions, []);
  const [f, setF] = useState({ zone: '', sector: '', size: '' });
  const [filtersOpen, setFiltersOpen] = useState(true);
  const [all, setAll] = useState(false);
  const [sel, setSel] = useState(null);
  const seg = useAsync(() => getSegments(f), [f.zone, f.sector, f.size]);
  const ctry = useAsync(getZones, []);

  const rows = seg.data || [];
  const shown = all ? rows : rows.slice(0, 15);
  const active = Object.values(f).filter(Boolean).length;

  const kpis = useMemo(() => {
    if (!rows.length) return null;
    const firms = rows.reduce((a, x) => a + x.firms, 0);
    const credit = rows.reduce((a, x) => a + x.access_rate * x.firms, 0) / firms;
    const eff = rows.reduce((a, x) => a + x.avg_efficiency * x.firms, 0) / firms;
    const total = ctry.data ? ctry.data.reduce((a, x) => a + x.firms, 0) : 0;
    const top = rows[0];
    return [
      { label: 'Firms covered', value: firms.toLocaleString(), pct: total ? firms / total : 1 },
      { label: 'Average bank-account access', value: pc(credit), pct: credit },
      { label: 'Average efficiency', value: Math.round(eff), sub: 'out of 100', pct: eff / 100 },
      { label: 'Top-priority segment', value: segName(top), sub: `${top.size} businesses`, text: true, pct: 1 },
    ];
  }, [rows, ctry.data]);

  const setFilter = (k) => (e) => { setF((p) => ({ ...p, [k]: e.target.value })); setAll(false); };
  const reset = () => { setF({ zone: '', sector: '', size: '' }); setAll(false); };

  const filterSelect = (k, label, list) => (
    <div className="field">
      <label htmlFor={`flt-${k}`}>{label}</label>
      <select id={`flt-${k}`} className="input" value={f[k]} onChange={setFilter(k)}>
        <option value="">All</option>
        {list.map((x) => <option key={x} value={x}>{x}</option>)}
      </select>
    </div>
  );

  let strip = null;
  if (seg.loading) strip = <div className="card"><Skeleton h={78} /></div>;
  else if (kpis) strip = <KpiStrip items={kpis} />;

  let table;
  if (seg.loading) table = <div className="card"><CardSkeleton lines={7} /></div>;
  else if (seg.error) table = <ErrorState message={seg.error.message} onRetry={seg.reload} />;
  else if (!rows.length) {
    table = (
      <EmptyState
        title="No segments match these filters"
        text="Try a different zone, sector or size, or clear the filters."
        action={<button type="button" className="btn btn-primary" onClick={reset}>Clear filters</button>}
      />
    );
  } else {
    table = (
      <section className="card">
        <div className="card-head"><h2>Where to lend first</h2><span className="muted small">{rows.length} segments, select one for details</span></div>
        <div className="tbl-wrap">
          <table className="tbl">
            <caption className="sr">Segments ranked by lending priority</caption>
            <thead><tr><th>Rank</th><th>Segment</th><th>Firms</th><th>Bank-account access</th><th>Avg efficiency</th><th>Access gap</th></tr></thead>
            <tbody>
              {shown.map((s) => (
                <tr key={s.id} onClick={() => setSel(s)}>
                  <td className="rank">{s.rank}</td>
                  <td>
                    <div className="seg-name">
                      <button type="button" className="linkbtn" onClick={(e) => { e.stopPropagation(); setSel(s); }}>{segName(s)}</button>
                      <div className="muted small ellipsis">{s.size} businesses</div>
                    </div>
                  </td>
                  <td>{s.firms.toLocaleString()}</td>
                  <td><Meter frac={s.access_rate} text={pc(s.access_rate)} color={C.orange} /></td>
                  <td><Meter frac={s.avg_efficiency / 100} text={Math.round(s.avg_efficiency)} color={C.lime} /></td>
                  <td>{pc(s.access_gap)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {rows.length > 15 && (
          <button type="button" className="btn more" onClick={() => setAll((a) => !a)}>{all ? 'Show top 15' : `Show all ${rows.length}`}</button>
        )}
      </section>
    );
  }

  let chart;
  if (ctry.loading) chart = <Skeleton h={280} />;
  else if (ctry.error) chart = <ErrorState bare message={ctry.error.message} onRetry={ctry.reload} />;
  else if (!ctry.data.length) chart = <EmptyState bare title="No zone data" text="The API returned no zones." />;
  else {
    const data = ctry.data.map((c) => ({
      zone: c.zone,
      credit: Math.round(c.access_rate * 1000) / 10,
      eff: Math.round(c.avg_efficiency_score * 10) / 10,
    }));
    chart = (
      <div className="tbl-wrap">
        <div style={{ minWidth: 420, height: 300 }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 8, right: 8, left: -12, bottom: 0 }} barGap={4}>
              <CartesianGrid vertical={false} stroke="rgba(255,255,255,.06)" />
              <XAxis dataKey="zone" tick={{ fill: C.muted, fontSize: 13 }} axisLine={false} tickLine={false} />
              <YAxis domain={[0, 100]} tick={{ fill: C.muted, fontSize: 13 }} axisLine={false} tickLine={false} />
              <Tooltip {...TIP} />
              <Legend wrapperStyle={{ fontSize: 13, color: C.muted }} />
              <Bar dataKey="credit" name="Bank-account access (%)" fill={C.orange} radius={[6, 6, 0, 0]} />
              <Bar dataKey="eff" name="Energy efficiency, proxy (/100)" fill={C.lime} radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    );
  }

  return (
    <div className="stack">
      <section className="card">
        <div className="filter-bar">
          <button
            type="button" className="btn" aria-expanded={filtersOpen} aria-controls="filters"
            onClick={() => setFiltersOpen((o) => !o)}
          >
            {filtersOpen ? 'Hide filters' : 'Show filters'}{active ? ` (${active} active)` : ''}
          </button>
          {active > 0 && <button type="button" className="btn btn-quiet" onClick={reset}>Clear filters</button>}
        </div>
        <div id="filters" className={`collapse${filtersOpen ? ' open' : ''}`}>
          <div>
            {opts.loading && <div className="filters"><Skeleton h={44} /><Skeleton h={44} /><Skeleton h={44} /></div>}
            {opts.error && <ErrorState bare message={opts.error.message} onRetry={opts.reload} />}
            {opts.data && (
              <div className="filters">
                {filterSelect('zone', 'Zone', opts.data.zones)}
                {filterSelect('sector', 'Sector', opts.data.sectors)}
                {filterSelect('size', 'Size', opts.data.size_bands)}
              </div>
            )}
          </div>
        </div>
      </section>
      {strip}
      {table}
      <section className="card">
        <div className="card-head"><h2>Zones compared</h2><span className="muted small">Bank-account access against average energy efficiency, all surveyed firms</span></div>
        {chart}
      </section>
      {sel && (
        <Modal title={segName(sel)} onClose={() => setSel(null)}>
          <p className="muted">{sel.size} businesses, ranked {sel.rank} for lending priority.</p>
          <dl className="dl">
            <dt>Firms</dt><dd>{sel.firms.toLocaleString()}</dd>
            <dt>Bank-account access</dt><dd>{pc(sel.access_rate)}</dd>
            <dt>Average efficiency</dt><dd>{Math.round(sel.avg_efficiency)} / 100</dd>
            <dt>Access gap</dt><dd>{pc(sel.access_gap)}</dd>
            <dt>Priority score</dt><dd>{sel.priority_score}</dd>
          </dl>
          <p className="muted small">The access gap is the share of businesses without a formal bank account. Priority score is the access gap times average efficiency (0 to 1). A higher score is a stronger case to reach this segment first. Segments need at least 8 surveyed firms. Survey sample only, not for real lending decisions.</p>
          <div className="modal-actions"><button type="button" className="btn btn-primary" onClick={() => setSel(null)}>Close</button></div>
        </Modal>
      )}
    </div>
  );
}
