/**
 * productService.js
 * Thin client for the Product Discovery backend (FastAPI, port 8002).
 *
 * In development, Vite proxies /api to http://127.0.0.1:8002.
 * Set VITE_PRODUCTS_API_BASE to point elsewhere (e.g. "https://api.example.com/api").
 */

// `import.meta.env` is Vite-specific; guard it so the service also works when imported
// by other bundlers or test runners during integration.
const API_BASE = (import.meta.env?.VITE_PRODUCTS_API_BASE ?? '/api').replace(/\/$/, '')

export const SORT_OPTIONS = [
  { value: 'relevance',  label: 'Best match' },
  { value: 'price_asc',  label: 'Price: low to high' },
  { value: 'price_desc', label: 'Price: high to low' },
]

export class ProductServiceError extends Error {
  constructor(message, { status = 0, details = [] } = {}) {
    super(message)
    this.name = 'ProductServiceError'
    this.status = status
    this.details = details
  }
}

const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
})

/** Format an integer rupee amount, e.g. 1299 -> "₹1,299". */
export function formatINR(amount) {
  return Number.isFinite(amount) ? inrFormatter.format(amount) : '—'
}

/**
 * Normalise costume data from Person 2A into the search payload.
 * Accepts either `costume_id` or the catalogue's `id`.
 */
export function toSearchPayload(costume) {
  if (!costume || typeof costume !== 'object') {
    throw new ProductServiceError('No costume data was provided.')
  }
  return {
    costume_id: costume.costume_id ?? costume.id,
    name: costume.name,
    aesthetic: costume.aesthetic,
    components: (costume.components ?? []).map((c) => ({
      id: c.id ?? c.component_id,
      name: c.name,
      type: c.type ?? 'other',
      search_keywords: c.search_keywords ?? [],
    })),
  }
}

async function request(path, options = {}) {
  let res
  try {
    res = await fetch(`${API_BASE}${path}`, options)
  } catch (err) {
    if (err?.name === 'AbortError') throw err
    throw new ProductServiceError(
      'Could not reach the product service. Make sure the backend is running on port 8002.'
    )
  }

  let body = null
  try {
    body = await res.json()
  } catch {
    // Non-JSON response (e.g. proxy error page)
  }

  if (!res.ok) {
    const message =
      body?.error ??
      (Array.isArray(body?.detail) ? body.detail.map((d) => d.msg).join('; ') : body?.detail) ??
      `The product service returned an error (HTTP ${res.status}).`
    throw new ProductServiceError(message, { status: res.status, details: body?.details ?? [] })
  }
  if (body === null) {
    throw new ProductServiceError('The product service returned an unreadable response.')
  }
  return body
}

/** GET /api/products/samples — sample costumes in Person 2A's format. */
export async function fetchSampleCostumes({ signal } = {}) {
  const data = await request('/products/samples', { signal })
  return data.costumes ?? []
}

/**
 * POST /api/products/search — component-wise products, price comparison and alternatives.
 * @param {object} costume  Person 2A costume: {costume_id|id, name, aesthetic, components}
 */
export async function searchProducts(
  costume,
  { sort = 'relevance', maxResults = 6, alternativesLimit = 3, signal } = {}
) {
  const params = new URLSearchParams({
    sort,
    max_results: String(maxResults),
    alternatives_limit: String(alternativesLimit),
  })
  return request(`/products/search?${params}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(toSearchPayload(costume)),
    signal,
  })
}
