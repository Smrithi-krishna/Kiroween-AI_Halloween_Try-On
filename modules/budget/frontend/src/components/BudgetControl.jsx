import React from 'react';

export default function BudgetControl({
  budget, setBudget, currency, setCurrency,
  estimated, usedPct, sym, currencies,
}) {
  const over   = estimated > budget;
  const warn   = !over && usedPct >= 80;

  const barMod = over ? 'over' : warn ? 'warn' : 'ok';

  return (
    <section className="bd-card bd-budget-control">
      <h2 className="bd-card__title">
        <span className="bd-card__title-icon">💰</span> Budget Settings
      </h2>

      <div className="bd-budget-control__row">
        {/* Currency selector */}
        <select
          className="bd-select"
          value={currency}
          onChange={e => setCurrency(e.target.value)}
          aria-label="Currency"
        >
          {Object.entries(currencies).map(([code, symbol]) => (
            <option key={code} value={code}>{symbol} {code}</option>
          ))}
        </select>

        {/* Budget input */}
        <div className="bd-budget-control__input-wrap">
          <span className="bd-budget-control__sym">{sym}</span>
          <input
            className="bd-input bd-budget-control__input"
            type="number"
            min="0"
            step="100"
            value={budget}
            onChange={e => setBudget(Math.max(0, Number(e.target.value)))}
            aria-label="Total budget"
          />
        </div>
      </div>

      {/* Progress bar */}
      <div className="bd-progress-wrap">
        <div className="bd-progress-track">
          <div
            className={`bd-progress-fill bd-progress-fill--${barMod}`}
            style={{ width: `${Math.min(usedPct, 100)}%` }}
          />
        </div>
        <div className="bd-progress-labels">
          <span>{sym}0</span>
          <span className={`bd-progress-pct bd-progress-pct--${barMod}`}>
            {usedPct.toFixed(0)}% used
          </span>
          <span>{sym}{budget.toLocaleString()}</span>
        </div>
      </div>

      {/* Status message */}
      {over && (
        <p className="bd-budget-control__status bd-budget-control__status--over">
          ⚠️ Over budget by {sym}{(estimated - budget).toLocaleString()}
        </p>
      )}
      {warn && !over && (
        <p className="bd-budget-control__status bd-budget-control__status--warn">
          🔥 Nearly at your limit — {sym}{(budget - estimated).toLocaleString()} left
        </p>
      )}
      {!over && !warn && estimated > 0 && (
        <p className="bd-budget-control__status bd-budget-control__status--ok">
          ✓ {sym}{(budget - estimated).toLocaleString()} still available
        </p>
      )}
    </section>
  );
}
