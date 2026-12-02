import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import ProductList from '../components/ProductList'
import {
  SORT_OPTIONS,
  fetchSampleCostumes,
  formatINR,
  searchProducts,
  toSearchPayload,
} from '../services/productService'
import styles from './ProductsPage.module.css'

/**
 * Product discovery and price comparison for a costume.
 *
 * Props
 *   costume   Optional. Costume from Person 2A: {costume_id|id, name, aesthetic, components}.
 *             When omitted (standalone mode), sample costumes are loaded from the backend.
 *   onResults Optional. Called with the full search response, e.g. to pass
 *             `budget_handoff` to Person 3's budget planner.
 *   embedded  Optional. Hide this page's own hero and footer (host app provides them).
 */
export default function ProductsPage({ costume: costumeProp = null, onResults, embedded = false }) {
  const standalone = !costumeProp

  const [samples, setSamples] = useState([])
  const [samplesError, setSamplesError] = useState('')
  const [selectedSampleId, setSelectedSampleId] = useState(null)

  const [sort, setSort] = useState('relevance')
  const [status, setStatus] = useState('idle')   // idle | loading | success | error
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [retryKey, setRetryKey] = useState(0)

  const costume = costumeProp ?? samples.find((s) => s.costume_id === selectedSampleId) ?? null

  // Re-search only when the costume's content changes, not its object identity,
  // so parents can pass inline objects without causing a fetch loop.
  const costumeKey = useMemo(
    () => (costume ? JSON.stringify(toSearchPayload(costume)) : null),
    [costume]
  )
  const costumeRef = useRef(costume)
  costumeRef.current = costume
  const onResultsRef = useRef(onResults)
  onResultsRef.current = onResults

  // ── Standalone: load sample costumes ────────────────────────────────────
  useEffect(() => {
    if (!standalone) return
    const controller = new AbortController()
    setSamplesError('')
    fetchSampleCostumes({ signal: controller.signal })
      .then((list) => {
        setSamples(list)
        setSelectedSampleId((cur) => cur ?? list[0]?.costume_id ?? null)
      })
      .catch((err) => {
        if (err.name !== 'AbortError') setSamplesError(err.message)
      })
    return () => controller.abort()
  }, [standalone, retryKey])

  // ── Search whenever the costume or sort order changes ──────────────────
  useEffect(() => {
    if (!costumeKey) return
    const controller = new AbortController()
    setStatus('loading')
    setError('')
    searchProducts(costumeRef.current, { sort, signal: controller.signal })
      .then((result) => {
        setData(result)
        setStatus('success')
        onResultsRef.current?.(result)
      })
      .catch((err) => {
        if (err.name === 'AbortError') return
        setError(err.message)
        setStatus('error')
      })
    return () => controller.abort()
  }, [costumeKey, sort, retryKey])

  const retry = useCallback(() => setRetryKey((k) => k + 1), [])

  const summary = data?.summary

  return (
    <div className={`${styles.page} ${embedded ? styles.embedded : ''}`}>
      {!embedded && (
        <header className={styles.hero}>
          <div className={styles.heroInner}>
            <span className={`${styles.heroIcon} anim-float`} aria-hidden="true">🛒</span>
            <div>
              <h1 className={styles.heroTitle}>Costume Marketplace</h1>
              <p className={styles.heroSubtitle}>Find every piece · Compare merchants · Save on the spell</p>
            </div>
            <span className={`${styles.heroIcon} anim-float`} style={{ animationDelay: '0.6s' }} aria-hidden="true">🎃</span>
          </div>
          <div className={styles.divider} aria-hidden="true" />
        </header>
      )}

      <main className={styles.main}>
        {/* ── Costume + sort controls ───────────────────────────────────── */}
        <section className={`${styles.controls} anim-fade-up`} aria-label="Search options">
          <div className={styles.costumeBlock}>
            {standalone ? (
              <>
                <p className={styles.label} id="sample-costumes-label">Sample costume</p>
                {samplesError ? (
                  <p className={styles.inlineError} role="alert">⚠ {samplesError}</p>
                ) : (
                  <div className={styles.chips} role="radiogroup" aria-labelledby="sample-costumes-label">
                    {samples.length === 0 && <span className={styles.chipSkeleton} aria-hidden="true" />}
                    {samples.map((s) => (
                      <button
                        key={s.costume_id}
                        type="button"
                        role="radio"
                        aria-checked={s.costume_id === selectedSampleId}
                        className={`${styles.chip} ${s.costume_id === selectedSampleId ? styles.chipActive : ''}`}
                        onClick={() => setSelectedSampleId(s.costume_id)}
                      >
                        {s.name}
                      </button>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <>
                <p className={styles.label}>Shopping for</p>
                <p className={styles.costumeName}>{costume.name}</p>
              </>
            )}
            {costume && (
              <p className={styles.costumeMeta}>
                {costume.aesthetic} · {costume.components?.length ?? 0} components
              </p>
            )}
          </div>

          <label className={styles.sortBlock}>
            <span className={styles.label}>Sort by</span>
            <select
              className={styles.select}
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              disabled={!costume}
            >
              {SORT_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </label>
        </section>

        {/* ── Sample-data notice ────────────────────────────────────────── */}
        {data && !data.is_live && (
          <div className={styles.notice} role="note">
            <span className={styles.noticeIcon} aria-hidden="true">⚠</span>
            <div>
              <strong>Sample data — not live listings.</strong>
              <p>{data.disclaimer}</p>
            </div>
          </div>
        )}

        {/* ── States ────────────────────────────────────────────────────── */}
        {status === 'loading' && (
          <div className={styles.loading} role="status" aria-live="polite">
            <span className={styles.spinner} aria-hidden="true" />
            <p>Searching the crypts for costume pieces…</p>
            <div className={styles.skeletonGrid} aria-hidden="true">
              {[0, 1, 2, 3].map((i) => <span key={i} className={styles.skeletonCard} />)}
            </div>
          </div>
        )}

        {status === 'error' && (
          <div className={styles.error} role="alert">
            <span className={styles.errorIcon} aria-hidden="true">💀</span>
            <div>
              <p className={styles.errorTitle}>Couldn’t load products</p>
              <p className={styles.errorMessage}>{error}</p>
            </div>
            <button type="button" className={styles.retryBtn} onClick={retry}>↺ Try again</button>
          </div>
        )}

        {status === 'success' && data && (
          <>
            {/* ── Summary ─────────────────────────────────────────────── */}
            <section className={`${styles.summary} anim-fade-up`} aria-label="Costume price summary">
              <div className={styles.stat}>
                <span className={styles.statLabel}>Best-match total</span>
                <span className={styles.statValue}>{formatINR(summary.recommended_total_inr)}</span>
              </div>
              <div className={styles.stat}>
                <span className={styles.statLabel}>With cheaper alternatives</span>
                <span className={styles.statValue}>{formatINR(summary.cheapest_alternative_total_inr)}</span>
              </div>
              <div className={`${styles.stat} ${styles.statSavings}`}>
                <span className={styles.statLabel}>Potential savings</span>
                <span className={styles.statValue}>{formatINR(summary.potential_savings_inr)}</span>
              </div>
              <div className={styles.stat}>
                <span className={styles.statLabel}>Components matched</span>
                <span className={styles.statValue}>
                  {summary.components_with_matches}/{summary.component_count}
                </span>
              </div>
            </section>

            {/* ── Component-wise listings ─────────────────────────────── */}
            {data.components.map((component, i) => (
              <ProductList
                key={`${data.costume_id}-${component.component_id}`}
                component={component}
                index={i}
              />
            ))}
          </>
        )}
      </main>

      {!embedded && (
        <footer className={styles.footer}>
          <p>
            Kiroween Costume Marketplace · Prices in INR ·{' '}
            {data?.is_live === false ? 'Sample data for demonstration' : 'Product discovery'}
          </p>
        </footer>
      )}
    </div>
  )
}
