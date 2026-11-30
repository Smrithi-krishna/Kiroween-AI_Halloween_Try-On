import React from 'react'
import { formatINR } from '../services/productService'
import { ProductImage } from './ProductCard'
import styles from './Alternatives.module.css'

/** Cheaper alternatives to the recommended product, with the price difference. */
export default function Alternatives({ alternatives = [], recommended, selectedId, onCompare }) {
  return (
    <section className={styles.panel} aria-label="Cheaper alternatives">
      <h4 className={styles.heading}>Cheaper alternatives</h4>

      {alternatives.length === 0 ? (
        <p className={styles.empty}>
          <span aria-hidden="true">🕸 </span>
          {recommended
            ? `${recommended.title} is already the best-value close match.`
            : 'No alternatives available.'}
        </p>
      ) : (
        <>
          {recommended && (
            <p className={styles.compared}>
              Compared with <strong>{recommended.title}</strong> at {formatINR(recommended.best_price_inr)}
            </p>
          )}
          <ul className={styles.list}>
            {alternatives.map((alt) => (
              <li key={alt.product_id}>
                <button
                  type="button"
                  className={`${styles.item} ${selectedId === alt.product_id ? styles.selected : ''}`}
                  onClick={() => onCompare?.(alt)}
                  aria-pressed={selectedId === alt.product_id}
                  aria-label={`${alt.title}, ${formatINR(alt.best_price_inr)}, saves ${formatINR(alt.price_difference_inr)}. Show price comparison.`}
                >
                  <ProductImage product={alt} size="sm" />
                  <span className={styles.info}>
                    <span className={styles.title}>{alt.title}</span>
                    <span className={styles.meta}>
                      {formatINR(alt.best_price_inr)} at {alt.best_merchant} · {Math.round(alt.relevance * 100)}% match
                    </span>
                  </span>
                  <span className={styles.saving}>
                    <span className={styles.savingAmount}>−{formatINR(alt.price_difference_inr)}</span>
                    <span className={styles.savingPercent}>{alt.savings_percent}% less</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}
