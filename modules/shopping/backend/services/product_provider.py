"""
product_provider.py
-------------------
Provides product search results for a list of search keywords.

Provider strategy:
  - If the environment variable SERPAPI_KEY is set, use the SerpAPI
    Google Shopping provider (real live results).
  - Otherwise, fall back to the bundled mock_products.json dataset.

Both providers return the same schema:
  List[Dict] where each dict has:
    title    (str)   – product title
    price    (float) – numeric price
    currency (str)   – ISO 4217 code, e.g. "USD" or "INR"
    store    (str)   – retailer name
    image    (str)   – image URL
    url      (str)   – product page URL
"""

import json
import logging
import os
from pathlib import Path
from typing import Any

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# Path to mock data (sibling file in the same directory)
# ---------------------------------------------------------------------------
_MOCK_DATA_PATH = Path(__file__).parent / "mock_products.json"


# ---------------------------------------------------------------------------
# Internal helpers
# ---------------------------------------------------------------------------

def _load_mock_data() -> dict[str, list[dict[str, Any]]]:
    """Load mock product data from disk. Returns an empty dict on failure."""
    try:
        with open(_MOCK_DATA_PATH, "r", encoding="utf-8") as f:
            data = json.load(f)
        # Strip the internal comment key if present
        data.pop("_comment", None)
        return data
    except FileNotFoundError:
        logger.error("mock_products.json not found at %s", _MOCK_DATA_PATH)
        return {}
    except json.JSONDecodeError as exc:
        logger.error("Failed to parse mock_products.json: %s", exc)
        return {}


def _search_mock(keywords: list[str]) -> list[dict[str, Any]]:
    """
    Look up products in the mock dataset.

    Tries each keyword (lowercase) in order and returns the first match found.
    If no keyword matches, returns an empty list.
    """
    mock_data = _load_mock_data()
    for kw in keywords:
        kw_lower = kw.lower()
        if kw_lower in mock_data:
            logger.debug("Mock hit for keyword '%s'", kw_lower)
            return mock_data[kw_lower]

    logger.warning(
        "No mock data found for any of the keywords: %s", keywords
    )
    return []


def _search_serpapi(keywords: list[str], api_key: str) -> list[dict[str, Any]]:
    """
    Query SerpAPI Google Shopping for the first keyword that returns results.

    Requires the 'requests' package. Each result is normalised to the shared
    product schema. Returns an empty list on network or parse errors.

    SerpAPI docs: https://serpapi.com/google-shopping-api
    """
    try:
        import requests  # local import – not required for mock path
    except ImportError:
        logger.error(
            "The 'requests' package is required for the SerpAPI provider. "
            "Install it with: pip install requests"
        )
        return []

    for keyword in keywords:
        url = "https://serpapi.com/search"
        params = {
            "engine": "google_shopping",
            "q": keyword,
            "api_key": api_key,
            "num": 4,  # limit to 4 results per keyword
        }

        try:
            response = requests.get(url, params=params, timeout=10)
            response.raise_for_status()
            data = response.json()
        except requests.RequestException as exc:
            logger.error("SerpAPI request failed for '%s': %s", keyword, exc)
            continue

        shopping_results = data.get("shopping_results", [])
        if not shopping_results:
            logger.debug("SerpAPI returned no results for keyword '%s'", keyword)
            continue

        # Normalise SerpAPI fields to our shared product schema
        products = []
        for item in shopping_results[:4]:
            products.append({
                "title": item.get("title", ""),
                "price": float(item.get("extracted_price", 0.0)),
                "currency": item.get("currency", "USD"),
                "store": item.get("source", "Unknown"),
                "image": item.get("thumbnail", ""),
                "url": item.get("link", ""),
            })

        if products:
            logger.debug(
                "SerpAPI returned %d results for keyword '%s'",
                len(products), keyword
            )
            return products

    logger.warning(
        "SerpAPI returned no results for any keyword: %s", keywords
    )
    return []


# ---------------------------------------------------------------------------
# Public API
# ---------------------------------------------------------------------------

def search_products(keywords: list[str]) -> list[dict[str, Any]]:
    """
    Search for products matching the given keywords.

    Parameters
    ----------
    keywords : list[str]
        Ordered list of search terms (e.g. from a component's search_keywords).
        The provider tries each keyword in order and returns results for the
        first one that yields matches.

    Returns
    -------
    list[dict]
        A list of product dicts, each with keys:
        title, price, currency, store, image, url.
        Returns an empty list if no products are found or an error occurs.
    """
    if not keywords:
        logger.warning("search_products called with an empty keywords list.")
        return []

    api_key = os.environ.get("SERPAPI_KEY", "").strip()

    if api_key:
        logger.info("Using SerpAPI provider (live data).")
        results = _search_serpapi(keywords, api_key)

        # Fall back to mock data if SerpAPI returns nothing
        if not results:
            logger.warning(
                "SerpAPI returned no results; falling back to mock data."
            )
            results = _search_mock(keywords)
    else:
        logger.info("SERPAPI_KEY not set – using mock data provider.")
        results = _search_mock(keywords)

    return results
