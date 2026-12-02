import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { fetchPlan } from '@modules/budget/frontend/src/api.js'
import BudgetIndicator from '@modules/budget/frontend/src/components/BudgetIndicator.jsx'
import OutfitSummary from '@modules/budget/frontend/src/components/OutfitSummary.jsx'
import AlternativeLooks from '@modules/budget/frontend/src/components/AlternativeLooks.jsx'
import BudgetPlanner from '@modules/budget/frontend/src/App.jsx'
import '@modules/budget/frontend/src/index.css'
import { formatINR, searchProducts } from '@modules/shopping/products/frontend/src/services/productService.js'
import StepLayout, { Banner, EmptyState } from '../components/StepLayout'
import { href, navigate } from '../lib/router'
import { useJourney } from '../lib/journey'

const LS_BUDGET = 'kiroween.budget'
const PRESETS = [1000, 2000, 3000, 5000]
const MAX_BUDGET = 1_000_000

// Person 3's planner categories (see modules/budget/frontend/src/App.jsx)
const TYPE_CATEGORY = { cape: 'Clothing', top: 'Clothing', dress: 'Clothing', hat: 'Accessories', accessory: 'Accessories', wig: 'Accessories', mask: 'Makeup & Extras' }
const TYPE_ICON = { cape: '🧛', top: '👕', dress: '👗', hat: '🎩', accessory: '🦇', wig: '💇', mask: '🎭' }

/* Other costumes' product options, used by Person 3's alternative-costume ranking.
   Cached for the session: the sample provider is deterministic. */
const otherHandoffCache = new Map()
async function loadOtherHandoffs(catalogue, excludeId) {
  const others = (catalogue ?? []).filter((c) => c.id !== excludeId)
  const results = await Promise.allSettled(others.map(async (c) => {
    if (!otherHandoffCache.has(c.id)) {
      const r = await searchProducts(c, { maxResults: 3, alternativesLimit: 0 })
      otherHandoffCache.set(c.id, r.budget_handoff)
    }
    return otherHandoffCache.get(c.id)
  }))
  return results.filter((r) => r.status === 'fulfilled').flatMap((r) => r.value)
}

function readBudget() {
  try { const v = Number(localStorage.getItem(LS_BUDGET)); return Number.isFinite(v) && v > 0 ? v : null } catch { return null }
}

export default function BudgetStep() {
  const { costume, catalogue, productsResult, setProductsResult, selectById, markVisited } = useJourney()
  useEffect(() => markVisited('budget'), [markVisited])

  /* ── 1. Product options from Person 2B (reuse, or fetch if the user skipped step 3) ── */
  const [handoffError, setHandoffError] = useState('')
  const [handoffRetry, setHandoffRetry] = useState(0)
  useEffect(() => {
    if (!costume || productsResult) return
    const controller = new AbortController()
    setHandoffError('')
    searchProducts(costume, { signal: controller.signal })
      .then(setProductsResult)
      .catch((err) => { if (err.name !== 'AbortError') setHandoffError(err.message) })
    return () => controller.abort()
  }, [costume, productsResult, setProductsResult, handoffRetry])

  const handoff = productsResult?.budget_handoff ?? null
  const summary = productsResult?.summary
  const isSample = productsResult ? !productsResult.is_live : true

  /* ── 2. Budget form ── */
  const [budgetInput, setBudgetInput] = useState(() => String(readBudget() ?? ''))
  const [owned, setOwned] = useState(() => new Set())
  useEffect(() => { setOwned(new Set()) }, [costume?.id])

  // Default budget: best-match total rounded up to the next ₹500
  useEffect(() => {
    if (budgetInput === '' && summary?.recommended_total_inr) {
      setBudgetInput(String(Math.ceil(summary.recommended_total_inr / 500) * 500))
    }
  }, [summary, budgetInput])

  const budget = Number(budgetInput)
  const budgetError =
    budgetInput.trim() === '' ? 'Enter a budget.'
      : !Number.isFinite(budget) || budget < 0 ? 'Budget must be a positive number.'
        : budget > MAX_BUDGET ? `Budget must be at most ${formatINR(MAX_BUDGET)}.`
          : ''

  const toggleOwned = (id) => setOwned((prev) => {
    const next = new Set(prev)
    next.has(id) ? next.delete(id) : next.add(id)
    return next
  })

  /* ── 3. Call Person 3's optimiser ── */
  const [planStatus, setPlanStatus] = useState('idle') // idle | loading | success | error
  const [plan, setPlan] = useState(null)
  const [planError, setPlanError] = useState('')
  const [plannedBudget, setPlannedBudget] = useState(null)
  const requestId = useRef(0)

  const runPlan = useCallback(async () => {
    if (!handoff || budgetError) return
    const id = ++requestId.current
    const components = handoff.filter((c) => !owned.has(c.component_id))
    try { localStorage.setItem(LS_BUDGET, String(budget)) } catch { /* ignore */ }

    if (components.length === 0) {
      setPlan({ allOwned: true, total_cost: 0, within_budget: true, outfit: [], alternatives: [] })
      setPlannedBudget(budget)
      setPlanStatus('success')
      return
    }

    setPlanStatus('loading')
    setPlanError('')
    try {
      const others = await loadOtherHandoffs(catalogue, costume.id)
      // Owned pieces are excluded from `components` directly. `owned_items` is not sent:
      // its keyword matching works on free-text item descriptions, so it could report a
      // piece the user ticked as "still needed".
      const payload = {
        budget,
        components,
        costume_id: costume.id,
        costumes: catalogue ?? [costume],
        products: [...handoff, ...others],
      }
      const res = await fetchPlan(payload)
      if (id !== requestId.current) return
      if (res._isMock) {
        throw new Error('The budget optimiser is offline (port 5003). Start it and try again — no demo plan is shown so the numbers stay real.')
      }
      setPlan(res)
      setPlannedBudget(budget)
      setPlanStatus('success')
    } catch (err) {
      if (id !== requestId.current) return
      setPlanError(err.message)
      setPlanStatus('error')
    }
  }, [handoff, budgetError, owned, budget, catalogue, costume])

  // Plan automatically once options and a default budget are ready.
  const autoPlanned = useRef(null)
  useEffect(() => {
    if (handoff && !budgetError && autoPlanned.current !== costume?.id) {
      autoPlanned.current = costume?.id
      runPlan()
    }
  }, [handoff, budgetError, costume, runPlan])

  /* ── 4. Seed Person 3's planner with the optimised outfit ── */
  const typeOf = useCallback((componentId) => costume?.components.find((c) => c.id === componentId)?.type, [costume])
  const plannerItems = useMemo(() => {
    if (!plan || !costume) return null
    const bought = (plan.outfit ?? []).map((o) => ({
      id: `plan_${o.component_id}`,
      name: o.title,
      category: TYPE_CATEGORY[typeOf(o.component_id)] ?? 'Accessories',
      price: Math.round(o.price),
      owned: false,
      selected: true,
      icon: TYPE_ICON[typeOf(o.component_id)] ?? '🎃',
    }))
    const ownedItems = costume.components.filter((c) => owned.has(c.id)).map((c) => ({
      id: `owned_${c.id}`,
      name: c.name,
      category: TYPE_CATEGORY[c.type] ?? 'Accessories',
      price: 0,
      owned: true,
      selected: false,
      icon: TYPE_ICON[c.type] ?? '🎃',
    }))
    return [...bought, ...ownedItems]
  }, [plan, costume, owned, typeOf])
  const plannerKey = plan ? `${costume?.id}-${plannedBudget}-${plan.total_cost}-${[...owned].sort().join(',')}` : 'none'

  const chooseAlternative = useCallback((alt) => {
    if (selectById(alt.id)) navigate('/products')
  }, [selectById])

  /* ── Render ── */
  if (!costume) {
    return (
      <StepLayout stepId="budget">
        <EmptyState icon="🎃" title="Select a costume to plan a budget"
          action={<a className="kw-btn kw-btn--primary" href={href('/catalogue')}>Browse the catalogue →</a>}>
          The optimiser chooses the best-matching products for each piece within your budget.
        </EmptyState>
      </StepLayout>
    )
  }

  const savings = plan && summary && !plan.allOwned ? summary.recommended_total_inr - plan.total_cost : 0

  return (
    <StepLayout
      stepId="budget"
      subtitle={`Fit ${costume.name} to your budget. The optimiser picks the best-matching option per piece that fits, and suggests other looks.`}
    >
      {handoffError && (
        <Banner tone="error" icon="💀" title="Couldn’t load product options"
          action={<button type="button" className="kw-btn kw-btn--ghost kw-btn--sm" onClick={() => setHandoffRetry((n) => n + 1)}>↺ Retry</button>}>
          {handoffError}
        </Banner>
      )}

      <div className="kw-budget">
        {/* ── Form ─────────────────────────────────────────────────────── */}
        <form
          className="kw-card kw-budget__form"
          onSubmit={(e) => { e.preventDefault(); runPlan() }}
          aria-label="Budget settings"
          noValidate
        >
          <h2 className="kw-card__title">Your budget</h2>

          <label className="kw-field">
            <span className="kw-field__label">Total budget (₹ INR)</span>
            <span className="kw-field__input-wrap">
              <span className="kw-field__prefix" aria-hidden="true">₹</span>
              <input
                className="kw-field__input"
                type="number"
                inputMode="numeric"
                min="0"
                max={MAX_BUDGET}
                step="100"
                value={budgetInput}
                onChange={(e) => setBudgetInput(e.target.value)}
                aria-invalid={!!budgetError}
                aria-describedby="budget-help"
              />
            </span>
            <span id="budget-help" className={`kw-field__help ${budgetError ? 'kw-field__help--error' : ''}`}>
              {budgetError || (summary ? `Best-match outfit costs ${formatINR(summary.recommended_total_inr)}; cheapest close matches ${formatINR(summary.cheapest_alternative_total_inr)}.` : 'Loading prices…')}
            </span>
          </label>

          <div className="kw-chip-row" aria-label="Budget presets">
            {PRESETS.map((p) => (
              <button key={p} type="button"
                className={`kw-chip ${budget === p ? 'kw-chip--active' : ''}`}
                onClick={() => setBudgetInput(String(p))}>
                {formatINR(p)}
              </button>
            ))}
          </div>

          <fieldset className="kw-owned">
            <legend className="kw-field__label">I already own…</legend>
            {costume.components.map((c) => (
              <label key={c.id} className="kw-check">
                <input type="checkbox" checked={owned.has(c.id)} onChange={() => toggleOwned(c.id)} />
                <span className="kw-check__box" aria-hidden="true" />
                <span>{c.name} <span className="kw-check__type">{c.type}</span></span>
              </label>
            ))}
          </fieldset>

          <button type="submit" className="kw-btn kw-btn--primary kw-btn--block"
            disabled={!handoff || !!budgetError || planStatus === 'loading'}>
            {planStatus === 'loading' ? 'Optimising…' : !handoff ? 'Loading product options…' : '🎃 Optimise my outfit'}
          </button>
          {isSample && (
            <p className="kw-fineprint">Prices are sample data from product discovery, not live listings.</p>
          )}
        </form>

        {/* ── Result ───────────────────────────────────────────────────── */}
        <div className="kw-budget__result" aria-live="polite">
          {planStatus === 'idle' && !handoffError && (
            <div className="kw-card kw-loading"><span className="kw-spinner" aria-hidden="true" />Gathering product options…</div>
          )}
          {planStatus === 'loading' && (
            <div className="kw-card kw-loading"><span className="kw-spinner" aria-hidden="true" />Running the budget optimiser…</div>
          )}
          {planStatus === 'error' && (
            <Banner tone="error" icon="💀" title="Couldn’t optimise the outfit"
              action={<button type="button" className="kw-btn kw-btn--ghost kw-btn--sm" onClick={runPlan}>↺ Try again</button>}>
              {planError}
            </Banner>
          )}

          {planStatus === 'success' && plan?.allOwned && (
            <Banner tone="success" icon="🎉" title="You already own every piece!">
              Nothing to buy for {costume.name}. Untick a piece to price it.
            </Banner>
          )}

          {planStatus === 'success' && plan && !plan.allOwned && (
            <div className="kw-plan">
              <BudgetIndicator
                withinBudget={plan.within_budget}
                totalCost={plan.total_cost}
                budget={plannedBudget}
                currency="INR"
              />
              {!plan.within_budget && (
                <Banner tone="warn" icon="⚠" title="No combination fits this budget">
                  The cheapest option for each piece is shown ({formatINR(plan.total_cost)}). Raise the budget, mark pieces
                  you own, or pick a cheaper look below.
                </Banner>
              )}
              {plan.within_budget && savings > 0 && (
                <Banner tone="success" icon="💸" title={`${formatINR(savings)} less than the best-match outfit`}>
                  The optimiser swapped in cheaper close matches to stay within {formatINR(plannedBudget)}.
                </Banner>
              )}
              <OutfitSummary outfit={plan.outfit} ownedAnalysis={plan.owned_analysis ?? null} sampleData={isSample} />
              <AlternativeLooks
                alternatives={plan.alternatives}
                alternativeCostumes={plan.alternative_costumes?.slice(0, 4)}
                currency="INR"
                sampleData={isSample}
                onSelectCostume={chooseAlternative}
              />
            </div>
          )}
        </div>
      </div>

      {/* ── Person 3's planner, seeded with the optimised outfit ──────────── */}
      {planStatus === 'success' && plannerItems && (
        <section className="kw-planner" aria-labelledby="planner-title">
          <div className="kw-planner__head">
            <h2 id="planner-title" className="kw-section-title">Outfit planner</h2>
            <p className="kw-section-sub">
              Your optimised outfit is loaded below. Add makeup or extras, adjust prices, mark purchases and watch the
              spending breakdown.
            </p>
          </div>
          <BudgetPlanner
            key={plannerKey}
            embedded
            initialItems={plannerItems}
            initialBudget={plannedBudget}
            storageKey={`kiroween_budget_journey_${costume.id}`}
          />
        </section>
      )}
    </StepLayout>
  )
}
