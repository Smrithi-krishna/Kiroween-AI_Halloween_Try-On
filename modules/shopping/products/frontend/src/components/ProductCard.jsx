import React from 'react'
import { formatINR } from '../services/productService'
import styles from './ProductCard.module.css'

/* Simple line illustrations per component type, used when a product has no photo. */
const ICONS = {
  hat: <path d="M32 6 L46 42 H18 Z M8 46 Q32 56 56 46 Q32 40 8 46 Z" />,
  cape: <path d="M22 10 Q32 16 42 10 L54 54 Q32 46 10 54 Z M26 10 Q32 20 38 10" />,
  top: <path d="M22 8 L32 14 L42 8 L56 18 L50 28 L44 24 V56 H20 V24 L14 28 L8 18 Z" />,
  mask: <path d="M8 22 Q32 10 56 22 Q56 44 32 50 Q8 44 8 22 Z M18 26 Q24 22 28 28 Q22 32 18 26 Z M36 28 Q40 22 46 26 Q42 32 36 28 Z" />,
  accessory: <path d="M32 6 L38 24 L56 24 L42 35 L47 54 L32 43 L17 54 L22 35 L8 24 L26 24 Z" />,
  dress: <path d="M24 6 H40 L38 20 L54 56 H10 L26 20 Z" />,
  wig: <path d="M14 30 Q14 8 32 8 Q50 8 50 30 L52 56 H42 L40 30 Q32 22 24 30 L22 56 H12 Z" />,
  other: <path d="M12 20 L32 10 L52 20 V46 L32 56 L12 46 Z M12 20 L32 30 L52 20 M32 30 V56" />,
}

export function ProductImage({ product, size = 'md' }) {
  if (product.image_url) {
    return (
      <div className={`${styles.imageWrap} ${styles[size]}`}>
        <img src={product.image_url} alt={product.title} loading="lazy" className={styles.photo} />
      </div>
    )
  }
  return (
    <div className={`${styles.imageWrap} ${styles[size]}`} role="img" aria-label={`Illustration of ${product.title}`}>
      <svg viewBox="0 0 64 64" className={styles.icon} aria-hidden="true">
        {ICONS[product.component_type] ?? ICONS.other}
      </svg>
      {size !== 'sm' && <span className={styles.illustrationTag}>Illustration</span>}
    </div>
  )
}

function merchantLinkLabel(product) {
  const offer = product.price_comparison.offers[0]
  return offer?.link_type === 'merchant_search'
    ? `Search on ${product.best_merchant}`
    : `View on ${product.best_merchant}`
}

export default function ProductCard({ product, isRecommended = false, isSelected = false, onCompare }) {
  const { price_comparison: pc } = product
  const matchPercent = Math.round(product.relevance * 100)

  return (
    <article
      className={`${styles.card} ${isSelected ? styles.selected : ''}`}
      aria-label={product.title}
    >
      <div className={styles.badges}>
        {isRecommended && <span className={styles.bestMatch}>✦ Best match</span>}
        {product.is_mock && <span className={styles.sampleBadge} title="Sample data — not a live listing">Sample</span>}
      </div>

      <ProductImage product={product} />

      <div className={styles.body}>
        <h4 className={styles.title}>{product.title}</h4>

        <div className={styles.priceRow}>
          <span className={styles.price}>{formatINR(product.best_price_inr)}</span>
          {pc.price_spread_inr > 0 && (
            <span className={styles.priceRange}>up to {formatINR(pc.highest_price_inr)}</span>
          )}
        </div>
        <p className={styles.priceNote}>
          {product.is_mock ? 'Sample price' : 'Lowest price'} at <strong>{product.best_merchant}</strong>
        </p>

        <div className={styles.match} aria-label={`Match ${matchPercent} percent`}>
          <span className={styles.matchBar}>
            <span className={styles.matchFill} style={{ width: `${matchPercent}%` }} />
          </span>
          <span className={styles.matchLabel}>{matchPercent}% match</span>
        </div>

        <div className={styles.actions}>
          <button
            type="button"
            className={styles.compareBtn}
            onClick={() => onCompare?.(product)}
            aria-pressed={isSelected}
          >
            Compare {pc.merchant_count} merchants
          </button>
          <a
            className={styles.shopLink}
            href={product.best_url}
            target="_blank"
            rel="noopener noreferrer"
          >
            {merchantLinkLabel(product)} <span aria-hidden="true">↗</span>
          </a>
        </div>
      </div>
    </article>
  )
}
