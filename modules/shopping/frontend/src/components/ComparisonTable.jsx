import React from 'react';

/**
 * ComparisonTable
 * ---------------
 * Side-by-side price comparison table for a set of product options.
 *
 * Props:
 *   options      {Array}   – [{title, price, currency, store, image, url}, …]
 *   lowestPrice  {number}  – the minimum price in the list (used to highlight)
 */
export default function ComparisonTable({ options, lowestPrice }) {
  if (!options || options.length === 0) return null;

  return (
    <div className="shop-comparison-wrapper" role="region" aria-label="Price comparison">
      <table className="shop-comparison-table">
        <thead>
          <tr>
            <th className="shop-comparison-table__th">Product</th>
            <th className="shop-comparison-table__th">Store</th>
            <th className="shop-comparison-table__th">Price</th>
            <th className="shop-comparison-table__th shop-comparison-table__th--action">
              Link
            </th>
          </tr>
        </thead>
        <tbody>
          {options.map((product, idx) => {
            const isCheapest = product.price === lowestPrice;
            return (
              <tr
                key={idx}
                className={`shop-comparison-table__row${isCheapest ? ' shop-comparison-table__row--cheapest' : ''}`}
              >
                <td className="shop-comparison-table__td shop-comparison-table__td--title">
                  {isCheapest && (
                    <span className="shop-comparison-table__cheapest-mark" aria-label="Cheapest">
                      ★{' '}
                    </span>
                  )}
                  {product.title}
                </td>
                <td className="shop-comparison-table__td">{product.store}</td>
                <td className="shop-comparison-table__td shop-comparison-table__td--price">
                  {product.currency} {product.price.toFixed(2)}
                </td>
                <td className="shop-comparison-table__td shop-comparison-table__td--action">
                  <a
                    className="shop-comparison-table__link"
                    href={product.url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    View →
                  </a>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
