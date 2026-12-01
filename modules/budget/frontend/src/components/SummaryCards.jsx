import React from 'react';

export default function SummaryCards({ budget, estimated, remaining, usedPct, sym }) {
  const cards = [
    {
      label: 'Total Budget',
      value: `${sym}${budget.toLocaleString()}`,
      icon: '🎃',
      mod: 'budget',
      hint: 'Your total spending limit',
    },
    {
      label: 'Estimated Spend',
      value: `${sym}${estimated.toLocaleString()}`,
      icon: '🛒',
      mod: 'spend',
      hint: 'Cost of selected items to buy',
    },
    {
      label: 'Remaining',
      value: `${sym}${Math.abs(remaining).toLocaleString()}`,
      icon: remaining >= 0 ? '✅' : '⚠️',
      mod: remaining >= 0 ? 'remaining' : 'over',
      hint: remaining >= 0 ? 'Still available' : 'Over budget',
    },
    {
      label: 'Budget Used',
      value: `${usedPct.toFixed(0)}%`,
      icon: '📊',
      mod: usedPct >= 100 ? 'over' : usedPct >= 80 ? 'warn' : 'ok',
      hint: `${usedPct.toFixed(1)}% allocated`,
    },
  ];

  return (
    <div className="bd-summary-cards">
      {cards.map(c => (
        <div key={c.label} className={`bd-summary-card bd-summary-card--${c.mod}`}>
          <div className="bd-summary-card__icon">{c.icon}</div>
          <div className="bd-summary-card__body">
            <span className="bd-summary-card__label">{c.label}</span>
            <span className="bd-summary-card__value">{c.value}</span>
            <span className="bd-summary-card__hint">{c.hint}</span>
          </div>
        </div>
      ))}
    </div>
  );
}
