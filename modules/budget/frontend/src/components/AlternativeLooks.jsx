import React, { useState } from 'react';

/**
 * AlternativeLooks
 * ----------------
 * Renders two sections:
 *
 *  1. Component-level alternatives (response.alternatives)
 *     — cheaper / different options for individual outfit items you can swap.
 *
 *  2. Costume-level alternatives (response.alternative_costumes)
 *     — entirely different costumes ranked by affordability + similarity.
 *
 * Props
 *   alternatives         (array) – component-swap options from the optimiser
 *   alternativeCostumes  (array) – ranked costume suggestions
 */
/*   currency             (string)  – currency of estimated costs (default from options)
 *   sampleData           (bool)    – options are sample data: label links as searches
 *   onSelectCostume      (fn)      – optional: lets the user switch to a suggested costume
 */
export default function AlternativeLooks({ alternatives, alternativeCostumes, currency, sampleData = false, onSelectCostume }) {
  const hasSwaps    = alternatives && alternatives.length > 0;
  const hasCostumes = alternativeCostumes && alternativeCostumes.length > 0;

  if (!hasSwaps && !hasCostumes) return null;

  return (
    <aside className="budget-alternatives" aria-label="Alternative looks">
      <h2 className="budget-alternatives__title">💡 Alternative Looks</h2>

      {/* ── Component swaps ─────────────────────────────────────── */}
      {hasSwaps && (
        <section className="budget-alternatives__section">
          <h3 className="budget-alternatives__subtitle">Swap options</h3>
          <p className="budget-alternatives__hint">
            These options weren't chosen but are still available as swaps.
          </p>
          <ul className="budget-alt-swap-list" role="list">
            {alternatives.map((opt, idx) => (
              <SwapCard key={`${opt.component_id}-${idx}`} option={opt} sampleData={sampleData} />
            ))}
          </ul>
        </section>
      )}

      {/* ── Full costume alternatives ────────────────────────────── */}
      {hasCostumes && (
        <section className="budget-alternatives__section">
          <h3 className="budget-alternatives__subtitle">Other looks you might like</h3>
          <ol className="budget-alt-costume-list" role="list">
            {alternativeCostumes.map((costume, rank) => (
              <AlternativeCostumeCard
                key={costume.id}
                costume={costume}
                rank={rank + 1}
                currency={currency ?? alternatives?.[0]?.currency}
                onSelect={onSelectCostume}
              />
            ))}
          </ol>
        </section>
      )}
    </aside>
  );
}

/* ── Component swap card ────────────────────────────────────────────────── */
function SwapCard({ option, sampleData }) {
  return (
    <li className="budget-swap-card">
      {option.image ? (
        <img className="budget-swap-card__image" src={option.image} alt={option.title} loading="lazy" />
      ) : (
        <span className="budget-swap-card__image budget-swap-card__image--empty" aria-hidden="true">🎃</span>
      )}
      <div className="budget-swap-card__body">
        <p className="budget-swap-card__type">
          {option.component_id.replace(/_/g, ' ')}
        </p>
        <p className="budget-swap-card__title">{option.title}</p>
        <p className="budget-swap-card__store">{option.store}</p>
      </div>
      <div className="budget-swap-card__right">
        <span className="budget-swap-card__price">
          {option.currency || 'USD'} {option.price.toFixed(2)}
        </span>
        {option.url && option.url !== '#' && (
          <a
            className="budget-btn budget-btn--ghost budget-btn--sm"
            href={option.url}
            target="_blank"
            rel="noopener noreferrer"
          >
            {sampleData ? 'Search →' : 'View →'}
          </a>
        )}
      </div>
    </li>
  );
}

/* ── Alternative costume card ───────────────────────────────────────────── */
function AlternativeCostumeCard({ costume, rank, currency = 'USD', onSelect }) {
  const [expanded, setExpanded] = useState(false);
  const scorePercent = Math.round((costume.combined_score ?? 0) * 100);
  const simPercent   = Math.round((costume.similarity_score ?? 0) * 100);

  const AESTHETIC_ICON = { gothic: '🖤', horror: '💀', fantasy: '✨', cute: '🍬' };

  return (
    <li className={`budget-alt-costume ${costume.within_budget ? '' : 'budget-alt-costume--over'}`}>
      {/* Rank badge */}
      <span className="budget-alt-costume__rank">#{rank}</span>

      <div className="budget-alt-costume__header">
        <div className="budget-alt-costume__meta">
          <span className="budget-alt-costume__aesthetic">
            {AESTHETIC_ICON[costume.aesthetic] ?? '🎃'} {costume.aesthetic}
          </span>
          <h4 className="budget-alt-costume__name">{costume.name}</h4>
        </div>

        <div className="budget-alt-costume__scores">
          <span className="budget-alt-costume__score-chip">
            🎯 {simPercent}% similar
          </span>
          <span
            className={`budget-alt-costume__budget-chip ${
              costume.within_budget
                ? 'budget-alt-costume__budget-chip--ok'
                : 'budget-alt-costume__budget-chip--over'
            }`}
          >
            {costume.within_budget ? '✅' : '⚠️'} ~{currency} {costume.estimated_cost.toFixed(2)}
          </span>
        </div>
      </div>

      {/* Combined score bar */}
      <div className="budget-alt-costume__bar-track">
        <div
          className="budget-alt-costume__bar-fill"
          style={{ width: `${scorePercent}%` }}
          aria-label={`Combined score ${scorePercent}%`}
        />
      </div>

      {/* Expandable component list */}
      <button
        className="budget-btn budget-btn--ghost budget-btn--xs"
        onClick={() => setExpanded(v => !v)}
        aria-expanded={expanded}
      >
        {expanded ? 'Hide components ▲' : 'Show components ▼'}
      </button>

      {onSelect && (
        <button
          className="budget-btn budget-btn--primary budget-btn--xs"
          onClick={() => onSelect(costume)}
        >
          Choose this look →
        </button>
      )}

      {expanded && (
        <ul className="budget-alt-costume__components">
          {costume.components.map(c => (
            <li key={c.id} className="budget-alt-costume__component-chip">
              <span className="budget-alt-costume__component-type">{c.type}</span>
              {c.name}
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}
