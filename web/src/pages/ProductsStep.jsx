import React, { useEffect } from 'react'
import ProductsPage from '@modules/shopping/products/frontend/src/pages/ProductsPage.jsx'
import StepLayout, { EmptyState } from '../components/StepLayout'
import { href } from '../lib/router'
import { useJourney } from '../lib/journey'

/** Step 3 — Person 2B's product discovery & price comparison for the selected costume. */
export default function ProductsStep() {
  const { costume, productsResult, setProductsResult, markVisited } = useJourney()
  useEffect(() => markVisited('products'), [markVisited])

  if (!costume) {
    return (
      <StepLayout stepId="products" nextDisabled nextLabel="Select a costume first">
        <EmptyState
          icon="🛒"
          title="Choose a costume to shop for"
          action={<a className="kw-btn kw-btn--primary" href={href('/catalogue')}>Browse the catalogue →</a>}
        >
          Product discovery searches merchants for each piece of the costume you select.
        </EmptyState>
      </StepLayout>
    )
  }

  return (
    <StepLayout
      stepId="products"
      subtitle={`Matching products for every piece of ${costume.name}, compared across merchants, with cheaper alternatives.`}
      nextLabel="Optimise my budget"
      nextHint={productsResult ? `${productsResult.summary.components_with_matches}/${productsResult.summary.component_count} pieces matched` : undefined}
    >
      <div className="kw-embed">
        <ProductsPage
          key={costume.id}
          embedded
          costume={costume}
          onResults={setProductsResult}
        />
      </div>
    </StepLayout>
  )
}
