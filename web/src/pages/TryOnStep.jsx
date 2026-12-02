import React, { useCallback, useEffect } from 'react'
import TryOnPage from '@modules/tryon/frontend/src/pages/TryOnPage.jsx'
import StepLayout, { Banner } from '../components/StepLayout'
import { href } from '../lib/router'
import { useJourney } from '../lib/journey'

/** Step 2 — the AI Try-On module, preselected with the catalogue costume. */
export default function TryOnStep() {
  const { costume, catalogue, selectCostume, markVisited } = useJourney()
  useEffect(() => markVisited('tryon'), [markVisited])

  // Picking another look inside Try-On updates the journey's costume,
  // so shopping and budgeting follow what the user actually tried on.
  const handleCostumeChange = useCallback((tryonId) => {
    if (!tryonId) return
    const match = catalogue?.find((c) => c.tryon_id === tryonId)
    if (match && match.id !== costume?.id) selectCostume(match)
  }, [catalogue, costume, selectCostume])

  const supported = costume?.tryon_id

  return (
    <StepLayout
      stepId="tryon"
      subtitle="Upload a photo for an AI costume edit, or start your webcam for live face and body tracking (Annabelle look)."
      nextLabel={costume ? `Shop ${costume.name}` : 'Shop the look'}
      nextDisabled={!costume}
      nextHint={!costume ? 'Pick a costume below or in the catalogue' : undefined}
    >
      {!costume && (
        <Banner icon="📜" title="No costume selected yet"
          action={<a className="kw-btn kw-btn--ghost kw-btn--sm" href={href('/catalogue')}>Open catalogue</a>}>
          Choose one of the try-on looks below, or pick any costume in the catalogue first.
        </Banner>
      )}
      {costume && !supported && (
        <Banner tone="warn" icon="🕯" title={`AI try-on isn’t available for ${costume.name} yet`}
          action={<a className="kw-btn kw-btn--primary kw-btn--sm" href={href('/products')}>Skip to shopping →</a>}>
          Try one of the {catalogue?.filter((c) => c.tryon_id).length ?? 8} supported looks below
          (choosing one switches your costume), or continue straight to shopping.
        </Banner>
      )}
      {costume && supported && (
        <Banner tone="success" icon="✦" title={`${costume.name} is ready to try on`}>
          It’s preselected below. Use <strong>Transform Me</strong> on an uploaded photo, or the Live Try-On tab
          {costume.tryon_id === 'annabelle' ? ' for real-time AR.' : '.'}
        </Banner>
      )}

      <div className="kw-embed">
        <TryOnPage
          embedded
          initialCostumeId={supported ? costume.tryon_id : null}
          onCostumeChange={handleCostumeChange}
        />
      </div>
    </StepLayout>
  )
}
