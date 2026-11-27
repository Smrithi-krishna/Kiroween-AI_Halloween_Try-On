/**
 * api.js
 * ------
 * Wrapper around POST /api/budget/plan.
 *
 * If the backend is unreachable (network error, 5xx) the function falls back
 * to the mock response so the UI stays usable during development.
 *
 * Request shape mirrors the backend contract exactly:
 *   { budget, components, owned_items?, costumes?, products?, costume_id? }
 *
 * Response shape:
 *   { total_cost, within_budget, outfit, alternatives,
 *     owned_analysis?, alternative_costumes? }
 */

import { MOCK_PLAN_RESPONSE } from './mockData.js';

const PLAN_URL = '/api/budget/plan';

/**
 * Call POST /api/budget/plan.
 *
 * @param {object} payload  - Full request body per the API contract.
 * @returns {Promise<object>} Resolved plan response (live or mock).
 *
 * Throws only if both the live call AND the mock path fail (should never
 * happen in practice).
 */
export async function fetchPlan(payload) {
  try {
    const res = await fetch(PLAN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const json = await res.json();

    // Surface API-level validation errors (400) as thrown errors so the UI
    // can display them directly rather than treating them as a backend outage.
    if (!res.ok) {
      throw new Error(json.error || `HTTP ${res.status}`);
    }

    return json;
  } catch (err) {
    // Network errors (backend not running) fall back to mock data silently.
    // Re-throw 400-level errors (they carry a meaningful message for the user).
    if (err.message && !err.message.startsWith('HTTP 5')) {
      // Distinguish between a validation error and a genuine network failure:
      // validation errors start with a human phrase, not "Failed to fetch".
      const isNetworkError =
        err.message === 'Failed to fetch' ||
        err.message.includes('NetworkError') ||
        err.message.startsWith('HTTP 5');

      if (!isNetworkError) {
        // 400-level error: surface it to the user
        throw err;
      }
    }

    // Backend is down or 5xx — use mock
    console.warn('[budget] Backend unavailable, using mock data.', err.message);
    return { ...MOCK_PLAN_RESPONSE, _isMock: true };
  }
}
