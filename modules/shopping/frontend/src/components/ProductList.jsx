import React, { useState } from 'react';
import { fetchCheaper } from '../api.js';
import ComparisonTable from './ComparisonTable.jsx';

/**
 * ProductList
 * -----------
 * Shows all product options for a single costume component.
 *
 * Props:
 *   componentId   {string}  – e.g. "vampire_cape"
 *   componentName {string}  – human-readable label
 *   options       {Array}   – [{title, price, currency, store, image, url}, …]
 */
export default function ProductList({ componentId, componentName, options }) {
  const [cheaperOptions, setCheaperOptions] = useState(null);
  const [cheaperLoading, setCheaperLoading] = useState(false);
  const [cheaperError, setCheaperError]     = useState(null);
  const [showComparison, setShowComparison] = useState(false);

  /* Determine the cheapest price in the current options list (same currency) */
  const lowestPrice = options.length
    ? Math.min(...options.map(o => o.price))
    : null;

  async function handleFindCheaper() {
    if (!lowestPrice) return;

    setCheaperLoading(true);
    setCheaperError(null);
    setShowComparison(false);

    try {
      const data = await fetchCheaper(componentId, lowestPrice);
      setCheaperOptions(data);
      setShowComparison(true);
    } catch (err) {
      setCheaperError(err.message);
    } finally {
      setCheaperLoading(false);
    }
  }

  return (
    <section className="shop-product-list" aria-labelledby={`pl-title-${componentId}`}>
      <h4 className="shop-product-list__title" id={`pl-title-${componentId}`}>
        {componentName}
      </h4>

      {options.length === 0 ? (
        <p className="shop-product-list__empty">No products found for this component.</p>
      ) : (
        <>
          {/* Product cards row */}
          <ul className="shop-product-cards" role="list">
            {options.map((product, idx) => (
              <ProductCard
                key={`${componentId}-${idx}`}
                product={product}
                isCheapest={product.price === lowestPrice}
              />
            ))}
          </ul>

          {/* Comparison table toggle */}
          <button
            className="shop-btn shop-btn--secondary shop-btn--sm"
            onClick={() => setShowComparison(v => !v)}
          >
            {showComparison ? 'Hide comparison ▲' : 'Compare prices ▼'}
          </button>

          {showComparison && !cheaperOptions && (
            <ComparisonTable
              options={options}
              lowestPrice={lowestPrice}
            />
          )}

          {/* Find cheaper button */}
          <button
            className="shop-btn shop-btn--ghost shop-btn--sm"
            onClick={handleFindCheaper}
            disabled={cheaperLoading}
          >
            {cheaperLoading ? 'Searching…' : '🔍 Find cheaper options'}
          </button>

          {cheaperError && (
            <p className="shop-inline-error" role="alert">⚠️ {cheaperError}</p>
          )}

          {/* Cheaper results */}
          {cheaperOptions && showComparison && (
            <div className="shop-cheaper-results">
              <h5 className="shop-cheaper-results__label">
                💸 Cheaper alternatives
              </h5>
              {cheaperOptions.length === 0 ? (
                <p className="shop-product-list__empty">
                  No cheaper options found under {options[0]?.currency} {lowestPrice}.
                </p>
              ) : (
                <ComparisonTable
                  options={cheaperOptions}
                  lowestPrice={Math.min(...cheaperOptions.map(o => o.price))}
                />
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}

/* ─────────────────────────────────────────────
   Internal: single product card
───────────────────────────────────────────── */
function ProductCard({ product, isCheapest }) {
  const { title, price, currency, store, image, url } = product;

  return (
    <li className={`shop-product-card${isCheapest ? ' shop-product-card--cheapest' : ''}`}>
      {isCheapest && (
        <span className="shop-product-card__cheapest-badge">Best price</span>
      )}

      <img
        className="shop-product-card__image"
        src={image || 'https://placehold.co/160x160?text=No+Image'}
        alt={title}
        loading="lazy"
      />

      <div className="shop-product-card__body">
        <p className="shop-product-card__title">{title}</p>
        <p className="shop-product-card__price">
          {currency} {price.toFixed(2)}
        </p>
        <p className="shop-product-card__store">{store}</p>
      </div>

      <a
        className="shop-btn shop-btn--primary shop-btn--sm shop-product-card__buy"
        href={url}
        target="_blank"
        rel="noopener noreferrer"
      >
        Buy →
      </a>
    </li>
  );
}
