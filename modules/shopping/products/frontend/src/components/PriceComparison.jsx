import React from 'react'
import { formatINR } from '../services/productService'
import { ProductImage } from './ProductCard'
import styles from './PriceComparison.module.css'

/**
 * Price comparison across merchants for one product, plus the lowest price
 * each merchant offers for the whole component.
 */
export default function PriceComparison({ product, merchantComparison = [] }) {
  if (!product) {
    return (
      <section className={styles.panel} aria-label="Price comparison">
        <h4 className={styles.heading}>Price comparison</h4>
        <p className={styles.empty}>Select a product to compare merchant prices.</p>
      </section>
    )
  }

  const { offers, lowest_price_inr: low, price_spread_inr: spread } = product.price_comparison
  const isSearchLink = offers[0]?.link_type === 'merchant_search'

  return (
    <section className={styles.panel} aria-label={`Price comparison for ${product.title}`}>
      <h4 className={styles.heading}>Price comparison</h4>

      <div className={styles.productRow}>
        <ProductImage product={product} size="sm" />
        <div>
          <p className={styles.productTitle}>{product.title}</p>
          <p className={styles.productMeta}>
            {offers.length} merchants
            {spread > 0 && <> · save up to <strong>{formatINR(spread)}</strong> by choosing the cheapest</>}
          </p>
        </div>
      </div>

      <table className={styles.table}>
        <caption className="visually-hidden">Merchant prices for {product.title}</caption>
        <thead>
          <tr>
            <th scope="col">Merchant</th>
            <th scope="col" className={styles.num}>{product.is_mock ? 'Sample price' : 'Price'}</th>
            <th scope="col" className={styles.num}>vs lowest</th>
            <th scope="col"><span className="visually-hidden">Link</span></th>
          </tr>
        </thead>
        <tbody>
          {offers.map((offer) => (
            <tr key={offer.merchant} className={offer.is_lowest ? styles.lowest : ''}>
              <th scope="row">
                {offer.merchant}
                {offer.is_lowest && <span className={styles.lowestTag}>Lowest</span>}
              </th>
              <td className={styles.num}>{formatINR(offer.price_inr)}</td>
              <td className={`${styles.num} ${styles.diff}`}>
                {offer.difference_from_lowest_inr === 0 ? '—' : `+${formatINR(offer.difference_from_lowest_inr)}`}
              </td>
              <td className={styles.linkCell}>
                <a href={offer.url} target="_blank" rel="noopener noreferrer"
                   aria-label={`${isSearchLink ? 'Search' : 'View'} on ${offer.merchant}`}>
                  {isSearchLink ? 'Search' : 'View'} ↗
                </a>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {isSearchLink && (
        <p className={styles.footnote}>Links open the merchant’s search page, not a specific listing.</p>
      )}

      {merchantComparison.length > 0 && (
        <>
          <h5 className={styles.subheading}>Lowest price per merchant (this component)</h5>
          <ul className={styles.merchantList}>
            {merchantComparison.map((m, i) => (
              <li key={m.merchant} className={styles.merchantItem}>
                <span className={styles.merchantName}>
                  {i === 0 && <span aria-hidden="true">🎃 </span>}{m.merchant}
                </span>
                <span className={styles.merchantProduct} title={m.product_title}>{m.product_title}</span>
                <span className={styles.merchantPrice}>{formatINR(m.lowest_price_inr)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}
