import React, { useMemo, useState } from 'react'
import ProductCard from './ProductCard'
import PriceComparison from './PriceComparison'
import Alternatives from './Alternatives'
import styles from './ProductList.module.css'

const TYPE_LABELS = {
  hat: 'Headwear', cape: 'Cape & cloak', top: 'Top', mask: 'Mask & face',
  accessory: 'Accessory', dress: 'Dress', wig: 'Wig', other: 'Item',
}

/** Product listings, price comparison and alternatives for one costume component. */
export default function ProductList({ component, index = 0 }) {
  const { products, alternatives, recommended_product_id: recommendedId } = component

  const recommended = useMemo(
    () => products.find((p) => p.product_id === recommendedId) ?? null,
    [products, recommendedId]
  )
  // Selected product for the comparison panel; defaults to the recommended one.
  const [selectedId, setSelectedId] = useState(recommendedId)
  const selected =
    products.find((p) => p.product_id === selectedId) ??
    alternatives.find((a) => a.product_id === selectedId) ??
    recommended

  return (
    <section
      className={`${styles.section} anim-fade-up`}
      style={{ animationDelay: `${0.05 + index * 0.08}s` }}
      aria-labelledby={`component-${component.component_id}`}
    >
      <header className={styles.header}>
        <div>
          <span className={styles.typeTag}>{TYPE_LABELS[component.component_type] ?? component.component_type}</span>
          <h3 id={`component-${component.component_id}`} className={styles.title}>
            {component.component_name}
          </h3>
        </div>
        <span className={styles.count}>
          {component.result_count} {component.result_count === 1 ? 'match' : 'matches'}
        </span>
      </header>

      {products.length === 0 ? (
        <div className={styles.empty} role="status">
          <span className={styles.emptyIcon} aria-hidden="true">🦇</span>
          <p>{component.message ?? 'No matching products found.'}</p>
        </div>
      ) : (
        <>
          <div className={styles.grid}>
            {products.map((p) => (
              <ProductCard
                key={p.product_id}
                product={p}
                isRecommended={p.product_id === recommendedId}
                isSelected={selected?.product_id === p.product_id}
                onCompare={() => setSelectedId(p.product_id)}
              />
            ))}
          </div>

          <div className={styles.details}>
            <PriceComparison product={selected} merchantComparison={component.merchant_comparison} />
            <Alternatives
              alternatives={alternatives}
              recommended={recommended}
              selectedId={selected?.product_id}
              onCompare={(alt) => setSelectedId(alt.product_id)}
            />
          </div>
        </>
      )}
    </section>
  )
}
