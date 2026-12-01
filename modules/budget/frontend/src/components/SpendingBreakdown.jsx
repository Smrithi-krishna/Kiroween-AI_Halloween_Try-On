import React, { useMemo } from 'react';

const CATEGORY_COLORS = {
  'Clothing':       '#FF7518',
  'Accessories':    '#a855f7',
  'Makeup & Extras':'#f59e0b',
};

export default function SpendingBreakdown({ items, sym, budget }) {
  const breakdown = useMemo(() => {
    const cats = {};
    items.filter(i => i.selected && !i.owned).forEach(i => {
      cats[i.category] = (cats[i.category] ?? 0) + i.price;
    });
    return Object.entries(cats).map(([cat, total]) => ({
      cat, total,
      color: CATEGORY_COLORS[cat] ?? '#6b7280',
    }));
  }, [items]);

  const grandTotal = breakdown.reduce((s, b) => s + b.total, 0);

  // Build donut SVG segments
  const R = 54, CX = 64, CY = 64;
  const circumference = 2 * Math.PI * R;
  let offset = 0;
  const segments = breakdown.map(b => {
    const pct  = grandTotal > 0 ? b.total / grandTotal : 0;
    const dash = pct * circumference;
    const seg  = { ...b, dash, offset, pct };
    offset += dash;
    return seg;
  });

  return (
    <section className="bd-card bd-breakdown">
      <h2 className="bd-card__title">
        <span className="bd-card__title-icon">📊</span> Spending Breakdown
      </h2>

      {grandTotal === 0 ? (
        <div className="bd-empty">
          <p className="bd-empty__text">Select items to buy to see your breakdown.</p>
        </div>
      ) : (
        <>
          {/* Donut chart */}
          <div className="bd-donut-wrap">
            <svg viewBox="0 0 128 128" className="bd-donut" aria-hidden="true">
              {/* Background ring */}
              <circle cx={CX} cy={CY} r={R} fill="none"
                stroke="rgba(255,255,255,0.06)" strokeWidth="20" />
              {segments.map((seg, i) => (
                <circle key={i} cx={CX} cy={CY} r={R} fill="none"
                  stroke={seg.color} strokeWidth="20"
                  strokeDasharray={`${seg.dash} ${circumference - seg.dash}`}
                  strokeDashoffset={-seg.offset}
                  strokeLinecap="butt"
                  style={{ transform: 'rotate(-90deg)', transformOrigin: '64px 64px' }}
                />
              ))}
              {/* Centre label */}
              <text x={CX} y={CY - 6} textAnchor="middle" className="bd-donut__centre-label">
                {sym}{grandTotal.toLocaleString()}
              </text>
              <text x={CX} y={CY + 10} textAnchor="middle" className="bd-donut__centre-sub">
                estimated
              </text>
            </svg>
          </div>

          {/* Legend */}
          <ul className="bd-breakdown-legend">
            {segments.map(seg => (
              <li key={seg.cat} className="bd-breakdown-legend__item">
                <span className="bd-breakdown-legend__dot" style={{ background: seg.color }} />
                <span className="bd-breakdown-legend__cat">{seg.cat}</span>
                <span className="bd-breakdown-legend__pct">
                  {(seg.pct * 100).toFixed(0)}%
                </span>
                <span className="bd-breakdown-legend__amt">
                  {sym}{seg.total.toLocaleString()}
                </span>
              </li>
            ))}
          </ul>

          {/* Budget usage bar */}
          {budget > 0 && (
            <div className="bd-breakdown__budget-bar">
              <span className="bd-breakdown__budget-label">
                {((grandTotal / budget) * 100).toFixed(0)}% of total budget
              </span>
              <div className="bd-progress-track">
                <div className="bd-progress-fill bd-progress-fill--ok"
                  style={{ width: `${Math.min((grandTotal / budget) * 100, 100)}%` }} />
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
