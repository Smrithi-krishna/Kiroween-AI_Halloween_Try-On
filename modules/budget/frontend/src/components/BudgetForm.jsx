import React, { useState } from 'react';
import { MOCK_COMPONENTS, OWNED_ITEM_SUGGESTIONS } from '../mockData.js';

/**
 * BudgetForm
 * ----------
 * Collects:
 *   - budget amount
 *   - "I already own" checklist (preset suggestions + free-text add)
 *
 * On submit it calls onSubmit({ budget, components, owned_items }) which the
 * parent uses to call the backend.
 *
 * Props
 *   onSubmit  (fn)   – called with the assembled payload
 *   loading   (bool) – disables the submit button while a request is in-flight
 */
export default function BudgetForm({ onSubmit, loading }) {
  const [budget, setBudget]           = useState('');
  const [budgetError, setBudgetError] = useState('');
  const [checkedItems, setCheckedItems] = useState(new Set());
  const [customItem, setCustomItem]   = useState('');
  const [extraItems, setExtraItems]   = useState([]); // user-added items

  // ── Owned-items list = presets + user additions ─────────────────────
  const allSuggestions = [...OWNED_ITEM_SUGGESTIONS, ...extraItems];

  function toggleOwned(item) {
    setCheckedItems(prev => {
      const next = new Set(prev);
      next.has(item) ? next.delete(item) : next.add(item);
      return next;
    });
  }

  function addCustomItem(e) {
    e.preventDefault();
    const trimmed = customItem.trim();
    if (!trimmed) return;
    if (!allSuggestions.includes(trimmed)) {
      setExtraItems(prev => [...prev, trimmed]);
    }
    // Auto-check the newly added item
    setCheckedItems(prev => new Set([...prev, trimmed]));
    setCustomItem('');
  }

  // ── Validate & submit ─────────────────────────────────────────────────
  function handleSubmit(e) {
    e.preventDefault();
    const parsed = parseFloat(budget);
    if (!budget || isNaN(parsed) || parsed < 0) {
      setBudgetError('Please enter a valid budget (0 or more).');
      return;
    }
    setBudgetError('');

    onSubmit({
      budget:      parsed,
      components:  MOCK_COMPONENTS,          // real app: passed in as props
      owned_items: [...checkedItems],
    });
  }

  return (
    <form className="budget-form" onSubmit={handleSubmit} noValidate>
      {/* ── Budget input ───────────────────────────────────────────── */}
      <div className="budget-form__field">
        <label className="budget-form__label" htmlFor="budget-input">
          Your budget
        </label>
        <div className="budget-form__input-row">
          <span className="budget-form__currency-symbol">$</span>
          <input
            id="budget-input"
            className={`budget-form__input${budgetError ? ' budget-form__input--error' : ''}`}
            type="number"
            min="0"
            step="0.01"
            placeholder="e.g. 60.00"
            value={budget}
            onChange={e => { setBudget(e.target.value); setBudgetError(''); }}
            aria-describedby={budgetError ? 'budget-error' : undefined}
          />
        </div>
        {budgetError && (
          <p className="budget-form__error" id="budget-error" role="alert">
            {budgetError}
          </p>
        )}
      </div>

      {/* ── Owned items checklist ─────────────────────────────────── */}
      <fieldset className="budget-form__fieldset">
        <legend className="budget-form__legend">
          👗 I already own…
          <span className="budget-form__legend-hint">
            (These won't be counted in the cost)
          </span>
        </legend>

        <ul className="budget-form__checklist" role="list">
          {allSuggestions.map(item => (
            <li key={item} className="budget-form__check-item">
              <label className="budget-form__check-label">
                <input
                  type="checkbox"
                  className="budget-form__checkbox"
                  checked={checkedItems.has(item)}
                  onChange={() => toggleOwned(item)}
                />
                <span className="budget-form__check-text">{item}</span>
              </label>
            </li>
          ))}
        </ul>

        {/* Add custom owned item */}
        <div className="budget-form__add-item">
          <input
            className="budget-form__input budget-form__input--sm"
            type="text"
            placeholder="Add your own item…"
            value={customItem}
            onChange={e => setCustomItem(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && addCustomItem(e)}
            aria-label="Add a custom owned item"
          />
          <button
            type="button"
            className="budget-btn budget-btn--ghost budget-btn--sm"
            onClick={addCustomItem}
            disabled={!customItem.trim()}
          >
            + Add
          </button>
        </div>
      </fieldset>

      {/* ── Submit ───────────────────────────────────────────────────── */}
      <button
        type="submit"
        className="budget-btn budget-btn--primary budget-form__submit"
        disabled={loading}
      >
        {loading ? 'Planning…' : '🎃 Plan my outfit'}
      </button>
    </form>
  );
}
