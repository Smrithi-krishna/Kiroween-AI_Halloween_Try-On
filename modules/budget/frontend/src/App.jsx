import React, { useState, useEffect, useCallback } from 'react';
import Header from './components/Header.jsx';
import SummaryCards from './components/SummaryCards.jsx';
import BudgetControl from './components/BudgetControl.jsx';
import ShoppingList from './components/ShoppingList.jsx';
import SpendingBreakdown from './components/SpendingBreakdown.jsx';
import ShoppingChecklist from './components/ShoppingChecklist.jsx';

// ── Default item catalogue ─────────────────────────────────────────────────
const DEFAULT_ITEMS = [
  // Clothing
  { id: 'c1', name: 'Black Dress',   category: 'Clothing',       price: 1299, owned: false, selected: false, icon: '👗' },
  { id: 'c2', name: 'Old Cloak',     category: 'Clothing',       price:  899, owned: false, selected: false, icon: '🧥' },
  { id: 'c3', name: 'Black Boots',   category: 'Clothing',       price: 1599, owned: false, selected: false, icon: '👢' },
  { id: 'c4', name: 'Corset',        category: 'Clothing',       price: 1199, owned: false, selected: false, icon: '🎀' },
  { id: 'c5', name: 'Gloves',        category: 'Clothing',       price:  349, owned: false, selected: false, icon: '🧤' },
  // Accessories
  { id: 'a1', name: 'Vampire Fangs', category: 'Accessories',    price:  149, owned: false, selected: false, icon: '🦷' },
  { id: 'a2', name: 'Witch Hat',     category: 'Accessories',    price:  499, owned: false, selected: false, icon: '🎩' },
  { id: 'a3', name: 'Skull Mask',    category: 'Accessories',    price:  399, owned: false, selected: false, icon: '💀' },
  { id: 'a4', name: 'Dark Wings',    category: 'Accessories',    price:  699, owned: false, selected: false, icon: '🦇' },
  { id: 'a5', name: 'Wizard Staff',  category: 'Accessories',    price:  799, owned: false, selected: false, icon: '🪄' },
  { id: 'a6', name: 'Jewellery',     category: 'Accessories',    price:  549, owned: false, selected: false, icon: '💍' },
  // Makeup
  { id: 'm1', name: 'Face Paint',    category: 'Makeup & Extras', price:  299, owned: false, selected: false, icon: '🎨' },
  { id: 'm2', name: 'Fake Blood',    category: 'Makeup & Extras', price:  199, owned: false, selected: false, icon: '🩸' },
  { id: 'm3', name: 'SFX Makeup',    category: 'Makeup & Extras', price:  899, owned: false, selected: false, icon: '✨' },
  { id: 'm4', name: 'Contact Lenses',category: 'Makeup & Extras', price: 1099, owned: false, selected: false, icon: '👁️' },
];

const CURRENCY_SYMBOLS = { INR: '₹', USD: '$', EUR: '€', GBP: '£' };
const LS_KEY = 'kiroween_budget_v1';

function loadState(key = LS_KEY) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}

/**
 * Props (all optional; omitted = standalone planner as before)
 *   embedded       hide the hero header and fixed background (host app provides them)
 *   initialItems   seed the shopping list, e.g. with the optimised outfit
 *   initialBudget  seed the budget
 *   storageKey     localStorage key (lets a host keep its own saved state)
 */
export default function App({ embedded = false, initialItems = null, initialBudget = null, storageKey = LS_KEY } = {}) {
  const saved = initialItems ? null : loadState(storageKey);

  const [budget,   setBudget]   = useState(initialBudget ?? saved?.budget   ?? 5000);
  const [currency, setCurrency] = useState(saved?.currency ?? 'INR');
  const [items,    setItems]    = useState(initialItems ?? saved?.items    ?? DEFAULT_ITEMS);

  // Persist to localStorage on every change
  useEffect(() => {
    localStorage.setItem(storageKey, JSON.stringify({ budget, currency, items }));
  }, [budget, currency, items, storageKey]);

  // ── Derived totals ────────────────────────────────────────────────────────
  const estimated = items
    .filter(i => i.selected && !i.owned)
    .reduce((s, i) => s + i.price, 0);

  const remaining = budget - estimated;
  const usedPct   = budget > 0 ? Math.min((estimated / budget) * 100, 100) : 0;

  // ── Item mutations ────────────────────────────────────────────────────────
  const toggleSelected = useCallback(id =>
    setItems(prev => prev.map(i => i.id === id ? { ...i, selected: !i.selected } : i)), []);

  const toggleOwned = useCallback(id =>
    setItems(prev => prev.map(i => i.id === id ? { ...i, owned: !i.owned, selected: i.owned ? i.selected : false } : i)), []);

  const updatePrice = useCallback((id, price) =>
    setItems(prev => prev.map(i => i.id === id ? { ...i, price: Math.max(0, price) } : i)), []);

  const removeItem = useCallback(id =>
    setItems(prev => prev.filter(i => i.id !== id)), []);

  const addItem = useCallback(({ name, category, price, icon }) => {
    setItems(prev => [...prev, {
      id: `custom_${Date.now()}`, name, category, price, owned: false, selected: false, icon: icon || '🎃',
    }]);
  }, []);

  const markPurchased = useCallback(id =>
    setItems(prev => prev.map(i => i.id === id ? { ...i, owned: true, selected: false } : i)), []);

  const reset = () => {
    setItems(initialItems ?? DEFAULT_ITEMS);
    setBudget(initialBudget ?? 5000);
    setCurrency('INR');
  };

  const sym = CURRENCY_SYMBOLS[currency] ?? currency;

  return (
    <div className={`bd-app${embedded ? ' bd-app--embedded' : ''}`}>
      {/* Background image layer — sits behind everything */}
      {!embedded && <div className="bd-bg" aria-hidden="true" />}

      <div className="bd-content">
        {embedded ? (
          <div className="bd-embedded-bar">
            <button className="bd-btn bd-btn--ghost bd-btn--sm" onClick={reset} title="Reset planner to the optimised outfit">
              ↺ Reset to plan
            </button>
          </div>
        ) : (
          <Header onReset={reset} />
        )}

        <SummaryCards
          budget={budget} estimated={estimated}
          remaining={remaining} usedPct={usedPct} sym={sym}
        />

        <div className="bd-grid">
          <div className="bd-grid__main">
            <BudgetControl
              budget={budget} setBudget={setBudget}
              currency={currency} setCurrency={setCurrency}
              estimated={estimated} usedPct={usedPct} sym={sym}
              currencies={CURRENCY_SYMBOLS}
            />
            <ShoppingList
              items={items}
              sym={sym}
              onToggleSelected={toggleSelected}
              onToggleOwned={toggleOwned}
              onUpdatePrice={updatePrice}
              onRemove={removeItem}
              onAdd={addItem}
              onMarkPurchased={markPurchased}
            />
          </div>

          <div className="bd-grid__side">
            <SpendingBreakdown items={items} sym={sym} budget={budget} />
            <ShoppingChecklist items={items} sym={sym} />
          </div>
        </div>
      </div>
    </div>
  );
}
