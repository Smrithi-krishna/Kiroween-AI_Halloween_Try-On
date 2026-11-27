import React, { useEffect, useState } from 'react';
import { fetchCatalogue } from '../api.js';
import CostumeCard from './CostumeCard.jsx';

/**
 * CataloguePage
 * -------------
 * Fetches the costume catalogue from the backend and renders costumes
 * grouped into labelled sections by aesthetic (gothic, horror, fantasy, cute).
 */

// Display order for aesthetics — unknown aesthetics appear at the end.
const AESTHETIC_ORDER = ['gothic', 'horror', 'fantasy', 'cute'];

const AESTHETIC_LABELS = {
  gothic:  '🖤 Gothic',
  horror:  '💀 Horror',
  fantasy: '✨ Fantasy',
  cute:    '🍬 Cute',
};

export default function CataloguePage() {
  const [grouped, setGrouped]   = useState(null); // null = loading
  const [error, setError]       = useState(null);

  useEffect(() => {
    fetchCatalogue()
      .then(data => setGrouped(data))
      .catch(err => setError(err.message));
  }, []);

  /* ── Loading state ── */
  if (!grouped && !error) {
    return (
      <div className="shop-catalogue shop-catalogue--loading">
        <span className="shop-spinner" aria-label="Loading catalogue…" />
        <p>Summoning costumes…</p>
      </div>
    );
  }

  /* ── Error state ── */
  if (error) {
    return (
      <div className="shop-catalogue shop-catalogue--error" role="alert">
        <p>⚠️ {error}</p>
      </div>
    );
  }

  /* ── Build sorted list of aesthetics that have at least one costume ── */
  const aesthetics = [
    ...AESTHETIC_ORDER.filter(a => grouped[a]?.length),
    ...Object.keys(grouped).filter(a => !AESTHETIC_ORDER.includes(a) && grouped[a]?.length),
  ];

  if (aesthetics.length === 0) {
    return (
      <div className="shop-catalogue shop-catalogue--empty">
        <p>No costumes found.</p>
      </div>
    );
  }

  return (
    <div className="shop-catalogue">
      {aesthetics.map(aesthetic => (
        <section key={aesthetic} className="shop-aesthetic-section">
          <h2 className="shop-aesthetic-section__title">
            {AESTHETIC_LABELS[aesthetic] ?? aesthetic}
          </h2>

          <div className="shop-costume-grid">
            {grouped[aesthetic].map(costume => (
              <CostumeCard key={costume.id} costume={costume} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
