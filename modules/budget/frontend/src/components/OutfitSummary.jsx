import React, { useState } from 'react';

/**
 * OutfitSummary
 * -------------
 * Shows the planned outfit as a list of chosen items, each with:
 *   image, title, store, price, similarity score, "Buy" link
 *
 * Also renders owned_analysis (covered / missing components) when present.
 *
 * Props
 *   outfit        (array)       – chosen options from the plan response
 *   ownedAnalysis (object|null) – from response.owned_analysis
 *   sampleData    (bool)        ? items are sample data: label links as searches
 */
export default function OutfitSummary({ outfit, ownedAnalysis, sampleData = false }) {
  const [showOwned, setShowOwned] = useState(true);

  if (!outfit || outfit.length === 0) return null;

  return (
    <section className="budget-outfit" aria-labelledby="outfit-title">
      <h2 className="budget-outfit__title" id="outfit-title">
        🧛 Your Outfit Plan
      </h2>

      {/* ── Owned analysis banner ────────────────────────────────── */}
      {ownedAnalysis && (
        <div className="budget-owned-analysis">
          <button
            className="budget-btn budget-btn--ghost budget-btn--sm budget-owned-analysis__toggle"
            onClick={() => setShowOwned(v => !v)}
            aria-expanded={showOwned}
          >
            👗 Owned items ({ownedAnalysis.owned_count} covered)
            {showOwned ? ' ▲' : ' ▼'}
          </button>

          {showOwned && (
            <div className="budget-owned-analysis__body">
              {ownedAnalysis.owned_matches.length > 0 && (
                <ul className="budget-owned-analysis__list">
                  {ownedAnalysis.owned_matches.map(m => (
                    <li key={m.component_id} className="budget-owned-analysis__item budget-owned-analysis__item--covered">
                      ✅ <strong>{m.component_name}</strong> covered by "{m.covered_by}"
                    </li>
                  ))}
                </ul>
              )}
              {ownedAnalysis.missing.length > 0 && (
                <ul className="budget-owned-analysis__list">
                  {ownedAnalysis.missing.map(m => (
                    <li key={m.component_id} className="budget-owned-analysis__item budget-owned-analysis__item--missing">
                      🛒 <strong>{m.component_name}</strong> still needed
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      )}

      {/* ── Outfit items ─────────────────────────────────────────── */}
      <ul className="budget-outfit__list" role="list">
        {outfit.map((item, idx) => (
          <OutfitItem key={`${item.component_id}-${idx}`} item={item} sampleData={sampleData} />
        ))}
      </ul>

      {/* ── Cost breakdown table ─────────────────────────────────── */}
      <CostBreakdown outfit={outfit} />
    </section>
  );
}

/* ── Individual outfit item card ────────────────────────────────────────── */
function OutfitItem({ item, sampleData }) {
  const scorePercent = Math.round((item.similarity_score ?? 0) * 100);

  return (
    <li className="budget-outfit-item">
      {item.image ? (
        <img className="budget-outfit-item__image" src={item.image} alt={item.title} loading="lazy" />
      ) : (
        <span className="budget-outfit-item__image budget-outfit-item__image--empty" aria-hidden="true">🎃</span>
      )}

      <div className="budget-outfit-item__body">
        <p className="budget-outfit-item__type">
          {item.component_id.replace(/_/g, ' ')}
        </p>
        <p className="budget-outfit-item__title">{item.title}</p>
        <p className="budget-outfit-item__store">{item.store}</p>

        {/* Similarity score bar */}
        <div className="budget-outfit-item__score" aria-label={`Match score ${scorePercent}%`}>
          <span className="budget-outfit-item__score-label">Match</span>
          <div className="budget-outfit-item__score-track">
            <div
              className="budget-outfit-item__score-fill"
              style={{ width: `${scorePercent}%` }}
            />
          </div>
          <span className="budget-outfit-item__score-value">{scorePercent}%</span>
        </div>
      </div>

      <div className="budget-outfit-item__right">
        <span className="budget-outfit-item__price">
          {item.currency || 'USD'} {item.price.toFixed(2)}
        </span>
        {item.url && item.url !== '#' && (
          <a
            className="budget-btn budget-btn--primary budget-btn--sm"
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
          >
            {sampleData ? 'Search →' : 'Buy →'}
          </a>
        )}
      </div>
    </li>
  );
}

/* ── Cost breakdown table ───────────────────────────────────────────────── */
function CostBreakdown({ outfit }) {
  const total    = outfit.reduce((s, o) => s + o.price, 0);
  const currency = outfit[0]?.currency || 'USD';

  return (
    <div className="budget-breakdown">
      <h3 className="budget-breakdown__title">Cost breakdown</h3>
      <table className="budget-breakdown__table">
        <thead>
          <tr>
            <th className="budget-breakdown__th">Component</th>
            <th className="budget-breakdown__th">Item</th>
            <th className="budget-breakdown__th budget-breakdown__th--price">Price</th>
          </tr>
        </thead>
        <tbody>
          {outfit.map((item, idx) => (
            <tr key={idx} className="budget-breakdown__row">
              <td className="budget-breakdown__td">
                {item.component_id.replace(/_/g, ' ')}
              </td>
              <td className="budget-breakdown__td">{item.title}</td>
              <td className="budget-breakdown__td budget-breakdown__td--price">
                {currency} {item.price.toFixed(2)}
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="budget-breakdown__total-row">
            <td className="budget-breakdown__td" colSpan={2}>Total</td>
            <td className="budget-breakdown__td budget-breakdown__td--price budget-breakdown__td--total">
              {currency} {total.toFixed(2)}
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
