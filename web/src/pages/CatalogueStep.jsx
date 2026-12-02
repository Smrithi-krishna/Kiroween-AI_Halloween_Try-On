import React, { useCallback } from 'react'
import CataloguePage from '@modules/shopping/frontend/src/components/CataloguePage.jsx'
import StepLayout from '../components/StepLayout'
import { navigate } from '../lib/router'
import { useJourney } from '../lib/journey'

/** Step 1 — Person 2A's catalogue, wired to the shared journey. */
export default function CatalogueStep() {
  const { costume, selectCostume } = useJourney()

  const toggleSelect = useCallback(
    (c) => selectCostume(costume?.id === c.id ? null : c),
    [costume, selectCostume]
  )
  const tryOn = useCallback((c) => { selectCostume(c); navigate('/tryon') }, [selectCostume])
  const shop = useCallback((c) => { selectCostume(c); navigate('/products') }, [selectCostume])

  return (
    <StepLayout
      stepId="catalogue"
      subtitle="Search by name, piece or style, filter by aesthetic, open the details for a full breakdown, then select your costume."
      nextLabel={costume ? `Try on ${costume.name}` : 'Select a costume first'}
      nextDisabled={!costume}
    >
      <CataloguePage
        selectedId={costume?.id ?? null}
        onSelect={toggleSelect}
        onTryOn={tryOn}
        onShop={shop}
      />
    </StepLayout>
  )
}
