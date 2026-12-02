import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { fetchCostumes } from '../api.js';
import CostumeCard from './CostumeCard.jsx';
import { AESTHETIC_LABELS, AESTHETIC_ORDER } from './constants.js';

/**
 * CataloguePage
 * -------------
 * Fetches the costume catalogue and renders costumes grouped into labelled
 * sections by aesthetic (gothic, horror, fantasy, cute), with search and filters.
 *
 * Props (all optional — see CostumeCard)
 *   selectedId   id of the currently selected costume
 *   onSelect, onTryOn, onShop   hand-off callbacks
 *   onLoaded(costumes)          called with the full catalogue once loaded
 */

const TYPE_LABELS = {
  hat: 'Headwear', cape: 'Cape / cloak', top: 'Top', mask: 'Mask / makeup',
  accessory: 'Accessory', dress: 'Dress', wig: 'Wig',
};

function matchesQuery(costume, words) {
  if (!words.length) return true;
  const text = [
    costume.name, costume.aesthetic, costume.description, ...(costume.highlights ?? []),
    ...costume.components.flatMap(c => [c.name, c.type, ...(c.search_keywords ?? [])]),
  ].join(' ').toLowerCase();
  return words.every(w => text.includes(w));
}

export default function CataloguePage({ selectedId = null, onSelect, onTryOn, onShop, onLoaded }) {
  const [data, setData]       = useState(null); // null = loading
  const [error, setError]     = useState(null);
  const [retry, setRetry]     = useState(0);

  const [query, setQuery]         = useState('');
  const [aesthetic, setAesthetic] = useState('');
  const [type, setType]           = useState('');
  const [tryonOnly, setTryonOnly] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setError(null);
    setData(null);
    fetchCostumes({}, { signal: controller.signal })
      .then(d => { setData(d); onLoaded?.(d.costumes); })
      .catch(err => { if (err.name !== 'AbortError') setError(err.message); });
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [retry]);

  // Filtering is done client-side for instant feedback; the backend supports
  // the same filters (q, aesthetic, type, tryon) for other API consumers.
  const filtered = useMemo(() => {
    if (!data) return [];
    const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return data.costumes.filter(c =>
      (!aesthetic || c.aesthetic === aesthetic) &&
      (!type || c.components.some(comp => comp.type === type)) &&
      (!tryonOnly || c.tryon_id) &&
      matchesQuery(c, words)
    );
  }, [data, query, aesthetic, type, tryonOnly]);

  const clearFilters = useCallback(() => {
    setQuery(''); setAesthetic(''); setType(''); setTryonOnly(false);
  }, []);
  const hasFilters = query || aesthetic || type || tryonOnly;

  /* ── Loading state ── */
  if (!data && !error) {
    return (
      <div className="shop-catalogue shop-catalogue--loading" role="status">
        <span className="shop-spinner" aria-hidden="true" />
        <p>Summoning costumes…</p>
      </div>
    );
  }

  /* ── Error state ── */
  if (error) {
    return (
      <div className="shop-catalogue shop-catalogue--error" role="alert">
        <p>⚠️ {error}</p>
        <button type="button" className="shop-btn shop-btn--primary" onClick={() => setRetry(r => r + 1)}>
          ↺ Try again
        </button>
      </div>
    );
  }

  const facetAesthetics = data.facets?.aesthetics ?? [];
  const facetTypes = data.facets?.component_types ?? [];

  /* ── Group filtered costumes by aesthetic in display order ── */
  const grouped = {};
  for (const c of filtered) (grouped[c.aesthetic] ??= []).push(c);
  const aesthetics = [
    ...AESTHETIC_ORDER.filter(a => grouped[a]?.length),
    ...Object.keys(grouped).filter(a => !AESTHETIC_ORDER.includes(a)),
  ];

  return (
    <div className="shop-catalogue">
      {/* ── Search & filters ─────────────────────────────────────── */}
      <section className="shop-filters" aria-label="Search and filter costumes">
        <label className="shop-search">
          <span className="shop-visually-hidden">Search costumes</span>
          <span className="shop-search__icon" aria-hidden="true">🔍</span>
          <input
            type="search"
            className="shop-search__input"
            placeholder="Search costumes, pieces or styles… e.g. “cape”, “doll”, “red”"
            value={query}
            onChange={e => setQuery(e.target.value)}
            maxLength={100}
          />
        </label>

        <div className="shop-filter-row">
          <div className="shop-chips" role="radiogroup" aria-label="Aesthetic">
            <button
              type="button" role="radio" aria-checked={!aesthetic}
              className={`shop-chip ${!aesthetic ? 'shop-chip--active' : ''}`}
              onClick={() => setAesthetic('')}
            >
              All <span className="shop-chip__count">{data.facets?.total ?? data.costumes.length}</span>
            </button>
            {facetAesthetics.map(a => (
              <button
                key={a.id} type="button" role="radio" aria-checked={aesthetic === a.id}
                className={`shop-chip ${aesthetic === a.id ? 'shop-chip--active' : ''}`}
                onClick={() => setAesthetic(aesthetic === a.id ? '' : a.id)}
              >
                {AESTHETIC_LABELS[a.id] ?? a.id} <span className="shop-chip__count">{a.count}</span>
              </button>
            ))}
          </div>

          <div className="shop-filter-controls">
            <label className="shop-select">
              <span className="shop-select__label">Includes</span>
              <select value={type} onChange={e => setType(e.target.value)}>
                <option value="">Any piece</option>
                {facetTypes.map(t => (
                  <option key={t.id} value={t.id}>{TYPE_LABELS[t.id] ?? t.id} ({t.count})</option>
                ))}
              </select>
            </label>
            <label className="shop-toggle">
              <input type="checkbox" checked={tryonOnly} onChange={e => setTryonOnly(e.target.checked)} />
              <span className="shop-toggle__track" aria-hidden="true" />
              AI try-on only
            </label>
          </div>
        </div>

        <p className="shop-results-meta" aria-live="polite">
          {filtered.length} of {data.costumes.length} costumes
          {hasFilters && (
            <button type="button" className="shop-btn shop-btn--link" onClick={clearFilters}>Clear filters</button>
          )}
        </p>
      </section>

      {aesthetics.length === 0 ? (
        <div className="shop-catalogue--empty" role="status">
          <p>🕸 No costumes match your search.</p>
          <button type="button" className="shop-btn shop-btn--secondary" onClick={clearFilters}>Clear filters</button>
        </div>
      ) : (
        aesthetics.map(a => (
          <section key={a} className="shop-aesthetic-section" aria-labelledby={`aesthetic-${a}`}>
            <h2 className="shop-aesthetic-section__title" id={`aesthetic-${a}`}>
              {AESTHETIC_LABELS[a] ?? a}
              <span className="shop-aesthetic-section__count">{grouped[a].length}</span>
            </h2>
            <div className="shop-costume-grid">
              {grouped[a].map(costume => (
                <CostumeCard
                  key={costume.id}
                  costume={costume}
                  isSelected={costume.id === selectedId}
                  onSelect={onSelect}
                  onTryOn={onTryOn}
                  onShop={onShop}
                />
              ))}
            </div>
          </section>
        ))
      )}
    </div>
  );
}
