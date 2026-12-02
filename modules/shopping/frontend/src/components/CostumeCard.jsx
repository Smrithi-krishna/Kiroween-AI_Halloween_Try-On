import React, { useState } from 'react';
import CostumeArt from './CostumeArt.jsx';
import CostumeDetails from './CostumeDetails.jsx';

export { AESTHETIC_LABELS } from './constants.js';

/**
 * CostumeCard
 * -----------
 * Displays one costume: image or illustration, aesthetic badge, description,
 * component chips and actions.
 *
 * Selection and hand-off are delegated to the parent so the card works both
 * standalone and inside the integrated Kiroween app:
 *   onSelect(costume)  – remember the costume as the user's choice
 *   onTryOn(costume)   – open AI Try-On (only for costumes with a tryon_id)
 *   onShop(costume)    – hand the costume's components to Product Discovery (2B)
 *
 * Product search used to happen inside this card; it now lives in Person 2B's
 * module, which receives the selected costume.
 */

export default function CostumeCard({ costume, isSelected = false, onSelect, onTryOn, onShop }) {
  const [showDetails, setShowDetails] = useState(false);

  /* Shared by the card and the details dialog. */
  const renderActions = (selected, closeDialog) => (
    <>
      {onSelect && (
        <button
          type="button"
          className={`shop-btn ${selected ? 'shop-btn--selected' : 'shop-btn--secondary'}`}
          onClick={() => onSelect(costume)}
          aria-pressed={selected}
        >
          {selected ? '✓ Selected' : 'Select'}
        </button>
      )}
      {onTryOn && costume.tryon_id && (
        <button
          type="button"
          className="shop-btn shop-btn--ghost"
          onClick={() => { closeDialog?.(); onTryOn(costume); }}
        >
          🪄 Try it on
        </button>
      )}
      {onShop && (
        <button
          type="button"
          className="shop-btn shop-btn--primary"
          onClick={() => { closeDialog?.(); onShop(costume); }}
        >
          Shop this look 🛒
        </button>
      )}
    </>
  );

  return (
    <article className={`shop-costume-card ${isSelected ? 'shop-costume-card--selected' : ''}`}>
      <div className="shop-costume-card__media">
        <CostumeArt costume={costume} />
        {costume.tryon_id && <span className="shop-costume-card__flag">AI try-on</span>}
      </div>

      <div className="shop-costume-card__content">
        {/* Card header */}
        <div className="shop-costume-card__header">
          <h3 className="shop-costume-card__name">{costume.name}</h3>
          <span className={`shop-badge shop-badge--${costume.aesthetic}`}>
            {costume.aesthetic}
          </span>
        </div>

        {costume.description && (
          <p className="shop-costume-card__desc">{costume.description}</p>
        )}

        {/* Component chips */}
        <ul className="shop-component-list" aria-label="Components">
          {costume.components.map(c => (
            <li key={c.id} className="shop-component-chip">
              <span className="shop-component-chip__type">{c.type}</span>
              {c.name}
            </li>
          ))}
        </ul>

        <div className="shop-actions">
          <button
            type="button"
            className="shop-btn shop-btn--link"
            onClick={() => setShowDetails(true)}
            aria-haspopup="dialog"
          >
            Details &amp; breakdown
          </button>
          {renderActions(isSelected)}
        </div>
      </div>

      {showDetails && (
        <CostumeDetails
          costume={costume}
          isSelected={isSelected}
          actions={renderActions}
          onClose={() => setShowDetails(false)}
        />
      )}
    </article>
  );
}
