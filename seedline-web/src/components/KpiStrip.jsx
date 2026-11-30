const clamp01 = (v) => Math.min(1, Math.max(0, Number(v) || 0));

// items: [{label, value, sub?, pct (0-1 bar length), text? (smaller type for words)}]
export default function KpiStrip({ items }) {
  return (
    <section className="card kpis-card" aria-label="Key numbers">
      <div className="kpis" style={{ '--n': items.length }}>
        {items.map((k) => (
          <div className="kpi" key={k.label}>
            <div className="kpi-label">{k.label}</div>
            <div className={`kpi-value${k.text ? ' text' : ''}`} title={String(k.value)}>{k.value}</div>
            {k.sub && <div className="kpi-sub" title={k.sub}>{k.sub}</div>}
            <div className="bar"><i style={{ width: `${Math.round(clamp01(k.pct) * 100)}%` }} /></div>
          </div>
        ))}
      </div>
    </section>
  );
}
