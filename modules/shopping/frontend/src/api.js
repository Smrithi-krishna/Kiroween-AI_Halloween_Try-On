/**
 * api.js
 * ------
 * Thin fetch wrappers for the Shopping backend API.
 * All requests go to /api (proxied to localhost:5002 by Vite in dev).
 *
 * Every function throws an Error with a human-readable message if the
 * server returns a non-OK response or a JSON { error } body.
 */

const BASE = '/api/shopping';

/** Unwrap a Response: throw on HTTP errors or JSON { error } bodies. */
async function handleResponse(res) {
  const json = await res.json();
  if (!res.ok) {
    throw new Error(json.error || `HTTP ${res.status}`);
  }
  return json;
}

/**
 * GET /api/shopping/catalogue
 * Returns costumes grouped by aesthetic.
 * @returns {Promise<Record<string, Array>>} e.g. { gothic: [...], horror: [...] }
 */
export async function fetchCatalogue() {
  const res = await fetch(`${BASE}/catalogue`);
  return handleResponse(res);
}

/**
 * POST /api/shopping/products
 * Returns product options for each component in the list.
 *
 * @param {Array<{id: string, name: string, type: string}>} components
 * @returns {Promise<Array<{component_id, options}>>}
 */
export async function fetchProducts(components) {
  const res = await fetch(`${BASE}/products`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ components }),
  });
  return handleResponse(res);
}

/**
 * POST /api/shopping/cheaper
 * Returns cheaper alternatives for a single component.
 *
 * @param {string} componentId
 * @param {number} maxPrice
 * @returns {Promise<Array>} list of cheaper product options
 */
export async function fetchCheaper(componentId, maxPrice) {
  const res = await fetch(`${BASE}/cheaper`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ component_id: componentId, max_price: maxPrice }),
  });
  return handleResponse(res);
}
