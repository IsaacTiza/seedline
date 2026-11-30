import { Fragment } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { getMetrics } from '../api.js';
import { useAsync } from '../useAsync.js';
import { C } from '../theme.js';
import KpiStrip from '../components/KpiStrip.jsx';
import Skeleton, { CardSkeleton } from '../components/Skeleton.jsx';
import { ErrorState, EmptyState } from '../components/ErrorState.jsx';

const Tick = ({ x, y, payload }) => {
  const t = String(payload.value);
  const s = t.length > 24 ? `${t.slice(0, 23)}…` : t;
  return <text x={x} y={y} dy={4} textAnchor="end" fill={C.text} fontSize={13}><title>{t}</title>{s}</text>;
};

export default function Transparency() {
  const m = useAsync(getMetrics, []);

  if (m.loading) {
    return (
      <div className="stack">
        <div className="card"><Skeleton h={78} /></div>
        <div className="card"><CardSkeleton lines={7} /></div>
        <div className="card"><CardSkeleton lines={4} /></div>
      </div>
    );
  }
  if (m.error) return <ErrorState message={m.error.message} onRetry={m.reload} />;

  const d = m.data;
  const trained = d.trained_at && !Number.isNaN(Date.parse(d.trained_at)) ? new Date(d.trained_at).toLocaleString() : 'not reported';
  const drivers = [...(d.drivers || [])].sort((a, b) => b.coef - a.coef);
  const limits = d.limitations || [];
  const zones = Object.entries(d.auc_by_zone || {}).map(([zone, auc]) => ({ zone, auc }));
  const f2 = (v) => (Number.isFinite(Number(v)) && v !== null ? Number(v).toFixed(2) : 'n/a');
  const pct = (v) => (Number.isFinite(Number(v)) && v !== null ? `${Math.round(v * 100)}%` : 'n/a');

  return (
    <div className="stack">
      {d.demo_data && (
        <p className="footnote">These figures come from synthetic demo data, not the real survey.</p>
      )}
      {d.weak_model && (
        <p className="footnote" role="alert">Warning: the model is weak (average accuracy across held-out zones is close to chance). Treat scores with extra care.</p>
      )}
      <KpiStrip
        items={[
          { label: 'AUC, unseen zones', value: f2(d.auc_mean), sub: 'average of held-out zones', pct: d.auc_mean },
          { label: 'AUC, unseen areas', value: f2(d.grouped_cv_auc), sub: 'grouped cross-validation', pct: d.grouped_cv_auc },
          { label: 'PR-AUC', value: f2(d.pr_auc), sub: `base rate ${pct(d.base_rate)}`, pct: d.pr_auc },
          { label: 'Accuracy', value: pct(d.accuracy), sub: `vs ${pct(d.majority_baseline)} by always guessing yes`, pct: d.accuracy },
          { label: 'Businesses', value: (d.n_total || 0).toLocaleString(), sub: `${(d.n_positive || 0).toLocaleString()} hold a bank account`, pct: d.n_total ? d.n_positive / d.n_total : 0 },
        ]}
      />
      <section className="card">
        <div className="card-head"><h2>What the model predicts</h2></div>
        <p className="muted"><strong>{d.target_name}.</strong> {d.target_definition}</p>
        <p className="muted small">The second score is the {d.score_name}, a proxy built from energy spend per worker, generator use and outage days.</p>
        {zones.length > 0 && (
          <>
            <h3 className="muted small" style={{ marginTop: 16 }}>Tested on a zone the model had not seen</h3>
            <dl className="dl">
              {zones.map((z) => (<Fragment key={z.zone}><dt>{z.zone}</dt><dd>AUC {f2(z.auc)}</dd></Fragment>))}
            </dl>
          </>
        )}
      </section>
      <section className="card">
        <div className="card-head"><h2>What drives the prediction</h2><span className="muted small">Lime bars raise bank-account likelihood, orange bars lower it</span></div>
        {drivers.length === 0 ? (
          <EmptyState bare title="No drivers reported" text="The API returned no model coefficients." />
        ) : (
          <div className="tbl-wrap">
            <div style={{ minWidth: 460, height: Math.max(260, drivers.length * 40 + 40) }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={drivers} layout="vertical" margin={{ top: 4, right: 16, left: 0, bottom: 4 }}>
                  <CartesianGrid horizontal={false} stroke="rgba(255,255,255,.06)" />
                  <XAxis type="number" tick={{ fill: C.muted, fontSize: 13 }} axisLine={false} tickLine={false} />
                  <YAxis type="category" dataKey="label" width={176} tick={<Tick />} axisLine={false} tickLine={false} />
                  <ReferenceLine x={0} stroke="rgba(255,255,255,.35)" />
                  <Tooltip
                    formatter={(v) => [Number(v).toFixed(3), 'Coefficient']}
                    contentStyle={{ background: C.row, border: '1px solid rgba(255,255,255,.18)', borderRadius: 12, color: C.text }}
                    labelStyle={{ color: C.text }} itemStyle={{ color: C.text }} cursor={{ fill: 'rgba(255,255,255,.05)' }}
                  />
                  <Bar dataKey="coef" radius={4}>
                    {drivers.map((x) => <Cell key={x.feature} fill={x.coef >= 0 ? C.lime : C.orange} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
      </section>
      <div className="two-col">
        <section className="card">
          <div className="card-head"><h2>Data sources</h2></div>
          <p className="muted">PeopleSuN Nigeria enterprise survey (2021), {(d.n_total || 0).toLocaleString()} small businesses in 3 of Nigeria's 6 geopolitical zones.</p>
          {d.attribution && <p className="muted small">{d.attribution}</p>}
          <p className="muted small trained">Model trained: {trained}</p>
        </section>
        <section className="card">
          <div className="card-head"><h2>Limitations</h2></div>
          {limits.length === 0 ? (
            <p className="muted">The API returned no limitations.</p>
          ) : (
            <ul className="limits">{limits.map((x) => <li key={x}>{x}</li>)}</ul>
          )}
        </section>
      </div>
    </div>
  );
}
