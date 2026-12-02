import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { fetchCostumes } from '@modules/shopping/frontend/src/api.js'

/**
 * Journey state shared by every step:
 *   catalogue      costumes from Person 2A's catalogue API
 *   costume        the selected costume (full catalogue entry)
 *   productsResult Person 2B's search response for that costume (incl. budget_handoff)
 *   visited        which steps the user has opened
 *
 * The selection is persisted in localStorage and the product results in
 * sessionStorage, so navigating between steps or reloading keeps context.
 */

const JourneyContext = createContext(null)

const LS_SELECTED = 'kiroween.selected'
const SS_PRODUCTS = 'kiroween.products'
const SS_VISITED = 'kiroween.visited'

function read(storage, key) {
  try { return JSON.parse(storage.getItem(key)) } catch { return null }
}
function write(storage, key, value) {
  try {
    value == null ? storage.removeItem(key) : storage.setItem(key, JSON.stringify(value))
  } catch { /* storage full or disabled */ }
}

export function JourneyProvider({ children }) {
  const [catalogue, setCatalogue] = useState(null)       // null = not loaded yet
  const [catalogueError, setCatalogueError] = useState('')
  const [catalogueReload, setCatalogueReload] = useState(0)

  // Snapshot of the selected costume, so later steps still work if the catalogue is offline.
  const [costume, setCostume] = useState(() => read(localStorage, LS_SELECTED))
  const [productsResult, setProductsResultState] = useState(() => read(sessionStorage, SS_PRODUCTS))
  const [visited, setVisited] = useState(() => read(sessionStorage, SS_VISITED) ?? [])

  useEffect(() => {
    const controller = new AbortController()
    setCatalogueError('')
    fetchCostumes({}, { signal: controller.signal })
      .then((d) => setCatalogue(d.costumes))
      .catch((err) => { if (err.name !== 'AbortError') setCatalogueError(err.message) })
    return () => controller.abort()
  }, [catalogueReload])

  // Refresh the snapshot from the live catalogue (picks up edits to catalogue.json).
  useEffect(() => {
    if (!catalogue || !costume) return
    const fresh = catalogue.find((c) => c.id === costume.id)
    if (fresh && JSON.stringify(fresh) !== JSON.stringify(costume)) setCostume(fresh)
  }, [catalogue, costume])

  useEffect(() => write(localStorage, LS_SELECTED, costume), [costume])
  useEffect(() => write(sessionStorage, SS_PRODUCTS, productsResult), [productsResult])
  useEffect(() => write(sessionStorage, SS_VISITED, visited), [visited])

  const selectCostume = useCallback((next) => {
    setCostume((cur) => {
      if (!next) return null
      if (cur?.id === next.id) return cur
      return next
    })
  }, [])

  const selectById = useCallback((id) => {
    const found = catalogue?.find((c) => c.id === id)
    if (found) selectCostume(found)
    return found ?? null
  }, [catalogue, selectCostume])

  const setProductsResult = useCallback((result) => setProductsResultState(result), [])

  const markVisited = useCallback((step) => {
    setVisited((v) => (v.includes(step) ? v : [...v, step]))
  }, [])

  // Product results only count for the costume they were searched for.
  const productsForCostume = productsResult && costume && productsResult.costume_id === costume.id
    ? productsResult
    : null

  const value = useMemo(() => ({
    catalogue, catalogueError, reloadCatalogue: () => setCatalogueReload((n) => n + 1),
    costume, selectCostume, selectById,
    productsResult: productsForCostume, setProductsResult,
    visited, markVisited,
  }), [catalogue, catalogueError, costume, selectCostume, selectById, productsForCostume, setProductsResult, visited, markVisited])

  return <JourneyContext.Provider value={value}>{children}</JourneyContext.Provider>
}

export function useJourney() {
  const ctx = useContext(JourneyContext)
  if (!ctx) throw new Error('useJourney must be used inside <JourneyProvider>')
  return ctx
}
