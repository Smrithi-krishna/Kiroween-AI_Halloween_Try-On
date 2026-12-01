"""
optimizer.py
------------
Budget-aware outfit optimiser for the budget module.

Problem
~~~~~~~
Given a budget and, for each costume component, a list of purchase options,
pick one option per component so that:
  1. The total price ≤ budget  (hard constraint)
  2. The sum of similarity_score values is maximised  (objective)

If no combination fits the budget, fall back to the globally cheapest option
per component and return within_budget=False.

Algorithm
~~~~~~~~~
We use a **multi-item bounded knapsack** solved with dynamic programming.
Prices are discretised into integer "cents" (multiplied by 100 and rounded)
so the DP table can be indexed by an integer capacity.

Complexity: O(N × C) where N = total number of options across all components
and C = budget in cents.  For typical Halloween-shopping workloads (< 20
components, < 10 options each, budget < $500) this is fast and exact.

Input schema (per option)
~~~~~~~~~~~~~~~~~~~~~~~~~
    component_id      (str)    – e.g. "vampire_cape"
    title             (str)    – product title
    price             (float)  – price in the working currency
    similarity_score  (float)  – match quality [0.0 … 1.0]
    currency          (str)    – ISO 4217 code  (optional, default "")
    store             (str)    – retailer name   (optional, default "")
    image             (str)    – image URL        (optional, default "")
    url               (str)    – product URL      (optional, default "")

Output schema
~~~~~~~~~~~~~
    within_budget  (bool)
    total_cost     (float)
    outfit         (list[dict])  – chosen option per component (full option dict
                                   plus a "component_id" key)
    alternatives   (list[dict])  – runner-up options that were considered but not
                                   chosen (useful for the UI's "swap" feature)
"""

from typing import Any


# ---------------------------------------------------------------------------
# Public API
# ---------------------------------------------------------------------------

def optimise_outfit(
    budget: float,
    components: list[dict[str, Any]],
) -> dict[str, Any]:
    """
    Choose one option per component to maximise total similarity within budget.

    Parameters
    ----------
    budget : float
        Maximum total spend (same currency as the option prices).
    components : list[dict]
        Each entry describes one component and its purchase options::

            {
                "component_id": "vampire_cape",
                "options": [
                    {
                        "title": "...",
                        "price": 18.99,
                        "similarity_score": 0.92,
                        "currency": "USD",
                        "store": "Amazon",
                        ...
                    },
                    ...
                ]
            }

    Returns
    -------
    dict with keys:
        within_budget  (bool)
        total_cost     (float)
        outfit         (list[dict])  – chosen option per component
        alternatives   (list[dict])  – runner-up options not chosen

    Raises
    ------
    ValueError
        If budget is negative, components is empty, or any component has no
        options, or a required field is missing/invalid.
    """
    # ── Input validation ──────────────────────────────────────────────────
    _validate_inputs(budget, components)

    # ── Normalise: attach component_id into each option dict ──────────────
    # Build a list of groups; each group is a list of option dicts.
    groups: list[list[dict[str, Any]]] = []
    for comp in components:
        cid = comp["component_id"]
        normed = []
        for opt in comp["options"]:
            normed.append({
                "component_id":    cid,
                "title":           opt.get("title", ""),
                "price":           float(opt["price"]),
                "similarity_score": float(opt["similarity_score"]),
                "currency":        opt.get("currency", ""),
                "store":           opt.get("store", ""),
                "image":           opt.get("image", ""),
                "url":             opt.get("url", ""),
            })
        groups.append(normed)

    # ── Attempt DP optimisation within budget ─────────────────────────────
    result = _dp_optimise(budget, groups)

    if result is not None:
        outfit, total = result
        alternatives = _collect_alternatives(groups, outfit)
        return {
            "within_budget": True,
            "total_cost":    round(total, 2),
            "outfit":        outfit,
            "alternatives":  alternatives,
        }

    # ── Fallback: cheapest option per component ───────────────────────────
    outfit = _cheapest_per_component(groups)
    total  = round(sum(o["price"] for o in outfit), 2)
    alternatives = _collect_alternatives(groups, outfit)

    return {
        "within_budget": False,
        "total_cost":    total,
        "outfit":        outfit,
        "alternatives":  alternatives,
    }


# ---------------------------------------------------------------------------
# Internal: validation
# ---------------------------------------------------------------------------

def _validate_inputs(budget: float, components: list[dict[str, Any]]) -> None:
    """Raise ValueError for any invalid input."""
    if budget < 0:
        raise ValueError(f"Budget must be non-negative, got {budget}.")

    if not components:
        raise ValueError("Components list must not be empty.")

    for comp in components:
        if "component_id" not in comp:
            raise ValueError("Each component must have a 'component_id' field.")

        cid = comp["component_id"]
        options = comp.get("options")

        if not options:
            raise ValueError(
                f"Component '{cid}' has no options. "
                "Every component must have at least one purchasable option."
            )

        for idx, opt in enumerate(options):
            if "price" not in opt:
                raise ValueError(
                    f"Option {idx} of component '{cid}' is missing 'price'."
                )
            if "similarity_score" not in opt:
                raise ValueError(
                    f"Option {idx} of component '{cid}' is missing 'similarity_score'."
                )
            try:
                price = float(opt["price"])
            except (TypeError, ValueError):
                raise ValueError(
                    f"Option {idx} of component '{cid}' has a non-numeric price: "
                    f"{opt['price']!r}."
                )
            if price < 0:
                raise ValueError(
                    f"Option {idx} of component '{cid}' has a negative price: {price}."
                )
            try:
                score = float(opt["similarity_score"])
            except (TypeError, ValueError):
                raise ValueError(
                    f"Option {idx} of component '{cid}' has a non-numeric "
                    f"similarity_score: {opt['similarity_score']!r}."
                )
            if not (0.0 <= score <= 1.0):
                raise ValueError(
                    f"Option {idx} of component '{cid}' has similarity_score "
                    f"{score} outside [0, 1]."
                )


# ---------------------------------------------------------------------------
# Internal: DP solver
# ---------------------------------------------------------------------------

# Discretisation factor: convert prices to integer cents.
_SCALE = 100


def _to_cents(price: float) -> int:
    """Round a float price to the nearest integer cent."""
    return round(price * _SCALE)


def _dp_optimise(
    budget: float,
    groups: list[list[dict[str, Any]]],
) -> tuple[list[dict[str, Any]], float] | None:
    """
    Multi-item bounded knapsack DP.

    One item must be chosen from each group (component).  The goal is to
    maximise total similarity_score subject to total price ≤ budget.

    Returns (chosen_options, total_price) or None if no combination fits.

    DP state
    --------
    dp[c] = best total similarity achievable using exactly the first k groups
            with total spend ≤ c cents.
    choice[k][c] = index of the option chosen for group k at capacity c.
    """
    capacity = _to_cents(budget)

    # Sentinel: -1.0 means "this capacity is unreachable"
    UNREACHABLE = -1.0

    # Initialise: before processing any group, only capacity 0 is reachable.
    dp: list[float] = [UNREACHABLE] * (capacity + 1)
    dp[0] = 0.0

    # choice[k][c] records which option index was picked for group k
    # when total capacity used so far is c cents.
    num_groups = len(groups)
    choice: list[list[int]] = [[-1] * (capacity + 1) for _ in range(num_groups)]

    for k, group in enumerate(groups):
        # Process from high capacity to low to avoid using the same group twice.
        new_dp: list[float] = [UNREACHABLE] * (capacity + 1)

        for c in range(capacity + 1):
            if dp[c] == UNREACHABLE:
                continue  # This capacity state is unreachable before group k

            for opt_idx, opt in enumerate(group):
                cost = _to_cents(opt["price"])
                new_c = c + cost

                if new_c > capacity:
                    continue  # Over budget

                score = dp[c] + opt["similarity_score"]

                if score > new_dp[new_c]:
                    new_dp[new_c] = score
                    choice[k][new_c] = opt_idx

        dp = new_dp

    # ── Find the best reachable final capacity ────────────────────────────
    best_score = UNREACHABLE
    best_cap   = -1
    for c in range(capacity + 1):
        if dp[c] > best_score:
            best_score = dp[c]
            best_cap   = c

    if best_cap == -1 or best_score == UNREACHABLE:
        return None  # Nothing fits in the budget

    # ── Backtrack to recover the chosen options ───────────────────────────
    chosen: list[dict[str, Any]] = [{}] * num_groups
    remaining = best_cap

    for k in range(num_groups - 1, -1, -1):
        opt_idx = choice[k][remaining]
        if opt_idx == -1:
            # Should not happen if dp is consistent, but guard anyway
            return None
        opt = groups[k][opt_idx]
        chosen[k] = opt
        remaining -= _to_cents(opt["price"])

    total_price = best_cap / _SCALE
    return chosen, total_price


# ---------------------------------------------------------------------------
# Internal: fallback and alternatives
# ---------------------------------------------------------------------------

def _cheapest_per_component(
    groups: list[list[dict[str, Any]]],
) -> list[dict[str, Any]]:
    """Return the cheapest option from each group."""
    return [min(group, key=lambda o: o["price"]) for group in groups]


def _collect_alternatives(
    groups: list[list[dict[str, Any]]],
    outfit: list[dict[str, Any]],
) -> list[dict[str, Any]]:
    """
    Collect every option that was NOT chosen, tagged with its component_id.
    Useful for the UI's "swap" / "find cheaper" feature.
    """
    # Build a set of (component_id, title) pairs that were chosen
    chosen_keys = {(o["component_id"], o["title"]) for o in outfit}

    alternatives = []
    for group in groups:
        for opt in group:
            key = (opt["component_id"], opt["title"])
            if key not in chosen_keys:
                alternatives.append(opt)

    return alternatives
