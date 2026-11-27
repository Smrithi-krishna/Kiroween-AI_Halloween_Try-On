import React from 'react';

/**
 * BudgetIndicator
 * ---------------
 * Large visual banner showing whether the planned outfit fits within budget.
 *
 * Props
 *   withinBudget  (bool)
 *   totalCost     (number)
 *   budget        (number)
 *   currency      (string) – e.g. "USD"
 *   isMock        (bool)   – true when showing fallback data
 */
export default function BudgetIndicator({ withinBudget, totalCost, budget, currency = 'USD', isMock }) {
  const remaining = budget - totalCost;
  const pct       = budget > 0 ? Math.min((totalCost / budget) * 100, 100) : 100;

  return (
    <div
      className={`budget-indicator ${withinBudget ? 'budget-indicator--ok' : 'budget-indicator--over'}`}
      role="status"
      aria-live="polite"
    >
      {/* Mock data notice */}
      {isMock && (
        <p className="budget-indicator__mock-notice">
          ⚠️ Backend offline — showing demo data
        </p>
      )}

      {/* Status badge */}
      <div className="budget-indicator__badge">
        {withinBudget ? '✅ Within budget' : '⚠️ Over budget'}
      </div>

      {/* Cost figures */}
      <div className="budget-indicator__costs">
        <div className="budget-indicator__cost-item">
          <span className="budget-indicator__cost-label">Total cost</span>
          <span className="budget-indicator__cost-value">
            {currency} {totalCost.toFixed(2)}
          </span>
        </div>
        <div className="budget-indicator__cost-item">
          <span className="budget-indicator__cost-label">Your budget</span>
          <span className="budget-indicator__cost-value">
            {currency} {budget.toFixed(2)}
          </span>
        </div>
        {withinBudget && (
          <div className="budget-indicator__cost-item budget-indicator__cost-item--savings">
            <span className="budget-indicator__cost-label">You save</span>
            <span className="budget-indicator__cost-value budget-indicator__cost-value--savings">
              {currency} {remaining.toFixed(2)}
            </span>
          </div>
        )}
      </div>

      {/* Progress bar */}
      <div className="budget-indicator__bar-track" role="presentation">
        <div
          className="budget-indicator__bar-fill"
          style={{ width: `${pct}%` }}
          aria-label={`${Math.round(pct)}% of budget used`}
        />
      </div>
      <p className="budget-indicator__bar-label">
        {Math.round(pct)}% of budget used
      </p>
    </div>
  );
}
