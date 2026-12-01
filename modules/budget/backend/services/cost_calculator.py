"""
cost_calculator.py
------------------
Pure calculation helpers for the budget module.

A "selected option" is a dict with at minimum:
    component_id  (str)   – e.g. "vampire_cape"
    title         (str)   – product title
    price         (float) – numeric price
    currency      (str)   – ISO 4217 code, e.g. "USD" or "INR"
    store         (str)   – retailer name

All items in a single call are assumed to share the same currency.
If currencies are mixed the total is still computed numerically but the
returned currency label will be taken from the first item.
"""

from typing import Any


def total_cost(selected_options: list[dict[str, Any]]) -> dict[str, Any]:
    """
    Sum the prices of the selected product options and return a breakdown.

    Parameters
    ----------
    selected_options : list[dict]
        Each dict must contain at least ``component_id``, ``price`` (float),
        and ``currency`` (str).  Extra keys (title, store, url …) are
        passed through unchanged in the breakdown.

    Returns
    -------
    dict with keys:
        total       (float)       – sum of all prices
        currency    (str)         – currency of the first item (or "" if empty)
        breakdown   (list[dict])  – one entry per option, each containing:
                                    component_id, title, price, currency, store
                                    and a boolean ``is_owned`` (always False here;
                                    owned items should be excluded before calling).

    Raises
    ------
    ValueError
        If any item is missing ``component_id`` or ``price``, or if ``price``
        cannot be coerced to a float.

    Examples
    --------
    >>> opts = [
    ...     {"component_id": "vampire_cape", "title": "Cape", "price": 18.99,
    ...      "currency": "USD", "store": "Amazon"},
    ...     {"component_id": "vampire_top",  "title": "Shirt", "price": 24.50,
    ...      "currency": "USD", "store": "Amazon"},
    ... ]
    >>> result = total_cost(opts)
    >>> result["total"]
    43.49
    >>> len(result["breakdown"])
    2
    """
    if not selected_options:
        return {"total": 0.0, "currency": "", "breakdown": []}

    breakdown = []
    running_total = 0.0
    currency = ""

    for idx, item in enumerate(selected_options):
        # ── Validate required fields ──────────────────────────────────────
        if "component_id" not in item:
            raise ValueError(
                f"Item at index {idx} is missing required field 'component_id'."
            )
        if "price" not in item:
            raise ValueError(
                f"Item '{item['component_id']}' is missing required field 'price'."
            )

        try:
            price = float(item["price"])
        except (TypeError, ValueError):
            raise ValueError(
                f"Item '{item['component_id']}' has a non-numeric price: {item['price']!r}."
            )

        if price < 0:
            raise ValueError(
                f"Item '{item['component_id']}' has a negative price: {price}."
            )

        # ── Accumulate ────────────────────────────────────────────────────
        running_total += price

        # Use the currency from the first item as the reference label
        if not currency:
            currency = item.get("currency", "")

        breakdown.append({
            "component_id": item["component_id"],
            "title":        item.get("title", ""),
            "price":        round(price, 2),
            "currency":     item.get("currency", currency),
            "store":        item.get("store", ""),
            "is_owned":     False,  # owned items are filtered upstream
        })

    return {
        "total":     round(running_total, 2),
        "currency":  currency,
        "breakdown": breakdown,
    }
