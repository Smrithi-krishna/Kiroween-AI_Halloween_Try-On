import React, { useState } from 'react';
import { fetchProducts } from '../api.js';
import ProductList from './ProductList.jsx';

/**
 * CostumeCard
 * -----------
 * Displays one costume with its name and component list.
 * When the user clicks "Shop This Look", it fetches products for every
 * component and renders a <ProductList> for each one.
 */
export default function CostumeCard({ costume }) {
  const [products, setProducts]   = useState(null); // null = not yet fetched
  const [loading, setLoading]     = useState(false);
  const [error, setError]         = useState(null);
  const [expanded, setExpanded]   = useState(false);

  async function handleShop() {
    if (expanded) {
      // Toggle closed if already open
      setExpanded(false);
      return;
    }

    // Only fetch once; reuse cached results on re-open
    if (!products) {
      setLoading(true);
      setError(null);
      try {
        const data = await fetchProducts(costume.components);
        setProducts(data);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }

    setExpanded(true);
  }

  /* ── Aesthetic badge colour map (CSS var fallback kept as backup) ── */
  const BADGE_MAP = {
    gothic:  'shop-badge--gothic',
    horror:  'shop-badge--horror',
    fantasy: 'shop-badge--fantasy',
    cute:    'shop-badge--cute',
  };

  return (
    <article className="shop-costume-card">
      {/* Card header */}
      <div className="shop-costume-card__header">
        <h3 className="shop-costume-card__name">{costume.name}</h3>
        <span className={`shop-badge ${BADGE_MAP[costume.aesthetic] ?? ''}`}>
          {costume.aesthetic}
        </span>
      </div>

      {/* Component chips */}
      <ul className="shop-component-list" aria-label="Components">
        {costume.components.map(c => (
          <li key={c.id} className="shop-component-chip">
            <span className="shop-component-chip__type">{c.type}</span>
            {c.name}
          </li>
        ))}
      </ul>

      {/* Shop button */}
      <button
        className="shop-btn shop-btn--primary"
        onClick={handleShop}
        disabled={loading}
        aria-expanded={expanded}
      >
        {loading ? 'Searching…' : expanded ? 'Close ✕' : 'Shop This Look 🛒'}
      </button>

      {/* Error */}
      {error && (
        <p className="shop-inline-error" role="alert">⚠️ {error}</p>
      )}

      {/* Expanded product lists, one per component */}
      {expanded && products && (
        <div className="shop-costume-card__products">
          {products.map(({ component_id, options }) => {
            const component = costume.components.find(c => c.id === component_id);
            return (
              <ProductList
                key={component_id}
                componentId={component_id}
                componentName={component?.name ?? component_id}
                options={options}
              />
            );
          })}
        </div>
      )}
    </article>
  );
}
