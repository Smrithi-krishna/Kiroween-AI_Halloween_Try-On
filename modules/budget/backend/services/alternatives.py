"""
alternatives.py
---------------
Suggests alternative costumes and reduces a costume to only its missing
components given items the user already owns.

Public functions
~~~~~~~~~~~~~~~~
    suggest_alternative_costumes(budget, costumes, products, target_id)
        Rank every costume other than the target by affordability and
        similarity to the target, returning a sorted list.

    recreate_with_owned(costume, owned_items)
        Map the user's owned clothing/props to component types using
        owned_items_map.json, then return only the components that still
        need to be purchased.

Owned-item matching
~~~~~~~~~~~~~~~~~~~
Matching is keyword-based: each user-supplied item description (e.g.
"black dress", "old cloak") is lowercased and checked for substring
matches against the keywords in owned_items_map.json.  Any component
whose type is covered by at least one matched item is marked as owned.
"""

import json
import logging
from pathlib import Path
from typing import Any

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# Paths
# ---------------------------------------------------------------------------

_MAP_PATH = Path(__file__).parent / "owned_items_map.json"


# ---------------------------------------------------------------------------
# Internal: load the keyword map
# ---------------------------------------------------------------------------

def _load_owned_items_map() -> list[dict[str, Any]]:
    """
    Load and return the mappings list from owned_items_map.json.
    Returns an empty list and logs an error on failure.
    """
    try:
        with open(_MAP_PATH, "r", encoding="utf-8") as f:
            data = json.load(f)
        return data.get("mappings", [])
    except FileNotFoundError:
        logger.error("owned_items_map.json not found at %s", _MAP_PATH)
        return []
    except json.JSONDecodeError as exc:
        logger.error("Failed to parse owned_items_map.json: %s", exc)
        return []


# ---------------------------------------------------------------------------
# Internal: resolve owned items → covered component types
# ---------------------------------------------------------------------------

def _covered_types(owned_items: list[str]) -> set[str]:
    """
    Given a list of plain-language owned-item descriptions, return the set
    of component types that are covered (i.e. do not need to be purchased).

    Matching is case-insensitive substring: if any keyword from a mapping
    entry appears in the item description, that entry's covered_types are
    added to the result.

    Parameters
    ----------
    owned_items : list[str]
        e.g. ["black dress", "old cloak", "vampire fangs"]

    Returns
    -------
    set[str]  e.g. {"top", "cape", "accessory"}
    """
    mappings = _load_owned_items_map()
    covered: set[str] = set()

    for item_desc in owned_items:
        item_lower = item_desc.lower().strip()
        for mapping in mappings:
            for keyword in mapping.get("keywords", []):
                if keyword in item_lower:
                    for t in mapping.get("covers_types", []):
                        covered.add(t)
                    break  # one keyword match per mapping entry is enough

    return covered


# ---------------------------------------------------------------------------
# Internal: similarity between two costumes (Jaccard on component types)
# ---------------------------------------------------------------------------

def _costume_similarity(costume_a: dict, costume_b: dict) -> float:
    """
    Compute a simple Jaccard similarity between two costumes based on
    their component types.

        similarity = |types_a ∩ types_b| / |types_a ∪ types_b|

    Returns a float in [0.0, 1.0].  Returns 0.0 if both are empty.
    """
    types_a = {c["type"] for c in costume_a.get("components", [])}
    types_b = {c["type"] for c in costume_b.get("components", [])}

    union = types_a | types_b
    if not union:
        return 0.0

    intersection = types_a & types_b
    return len(intersection) / len(union)


# ---------------------------------------------------------------------------
# Internal: estimate minimum cost of a costume from products data
# ---------------------------------------------------------------------------

def _min_cost(costume: dict, products: list[dict]) -> float:
    """
    Estimate the minimum purchase cost for a costume by summing the cheapest
    available option for each of its components.

    ``products`` is the list returned by POST /api/shopping/products:
        [{component_id, options: [{price, ...}]}, ...]

    If a component has no products data, its cost contribution is 0 (unknown).

    Parameters
    ----------
    costume  : dict   – a costume entry from the catalogue
    products : list   – product data for all components

    Returns
    -------
    float – estimated minimum cost (0.0 if products is empty)
    """
    # Build a fast lookup: component_id → list of prices
    price_map: dict[str, list[float]] = {}
    for entry in products:
        cid = entry.get("component_id", "")
        opts = entry.get("options", [])
        prices = [float(o["price"]) for o in opts if "price" in o]
        if prices:
            price_map[cid] = prices

    total = 0.0
    for component in costume.get("components", []):
        cid = component["id"]
        if cid in price_map:
            total += min(price_map[cid])
        # If no price data is available for this component, skip (treat as 0)

    return round(total, 2)


# ---------------------------------------------------------------------------
# Public API
# ---------------------------------------------------------------------------

def suggest_alternative_costumes(
    budget: float,
    costumes: list[dict],
    products: list[dict],
    target_id: str,
) -> list[dict]:
    """
    Rank every costume (except the target) by a combined score of affordability
    and similarity to the target costume.

    Ranking formula
    ~~~~~~~~~~~~~~~
    For each candidate costume c:

        affordability_score = 1.0  if estimated_cost(c) ≤ budget
                            = budget / estimated_cost(c)  otherwise (partial)

        similarity_score = Jaccard similarity of component types with the target

        combined_score = 0.5 × affordability_score + 0.5 × similarity_score

    Costumes are sorted by combined_score descending.

    Parameters
    ----------
    budget     : float        – user's total spend limit
    costumes   : list[dict]   – all costumes from the catalogue
                                each has {id, name, aesthetic, components:[...]}
    products   : list[dict]   – [{component_id, options:[{price,...}]}]
                                used to estimate cost per costume
    target_id  : str          – the costume the user originally wanted;
                                excluded from results

    Returns
    -------
    list[dict] sorted by combined_score descending. Each entry:
        id                (str)
        name              (str)
        aesthetic         (str)
        estimated_cost    (float)
        within_budget     (bool)
        similarity_score  (float)   – similarity to target
        combined_score    (float)
        components        (list)
    """
    if budget < 0:
        raise ValueError(f"Budget must be non-negative, got {budget}.")
    if not costumes:
        raise ValueError("Costumes list must not be empty.")

    # Locate the target costume for similarity comparison
    target = next((c for c in costumes if c["id"] == target_id), None)
    if target is None:
        # If target not found, similarity is undefined — treat all as 0
        logger.warning("Target costume '%s' not found; similarity will be 0.", target_id)

    ranked = []
    for costume in costumes:
        if costume["id"] == target_id:
            continue  # Skip the target itself

        cost = _min_cost(costume, products)

        if cost > 0:
            affordability = 1.0 if cost <= budget else round(budget / cost, 4)
        else:
            # No price data: assume affordable but rank lower via similarity only
            affordability = 0.5

        similarity = _costume_similarity(target, costume) if target else 0.0
        combined   = round(0.5 * affordability + 0.5 * similarity, 4)

        ranked.append({
            "id":               costume["id"],
            "name":             costume["name"],
            "aesthetic":        costume.get("aesthetic", ""),
            "components":       costume.get("components", []),
            "estimated_cost":   cost,
            "within_budget":    cost <= budget,
            "similarity_score": round(similarity, 4),
            "combined_score":   combined,
        })

    # Sort by combined_score descending; use name as a stable tiebreaker
    ranked.sort(key=lambda x: (-x["combined_score"], x["name"]))
    return ranked


def recreate_with_owned(
    costume: dict,
    owned_items: list[str],
) -> dict:
    """
    Determine which costume components the user still needs to buy, given
    items they already own.

    Owned items are matched to component types via the keyword map in
    owned_items_map.json.  Each component type can only be covered once
    (first-come, first-served per owned item).

    Parameters
    ----------
    costume     : dict        – one costume entry: {id, name, components:[...]}
                                each component: {id, name, type, search_keywords}
    owned_items : list[str]   – plain-language descriptions, e.g.
                                ["black dress", "old cloak", "vampire fangs"]

    Returns
    -------
    dict:
        costume_id      (str)
        costume_name    (str)
        owned_matches   (list[dict])  – components covered by owned items:
                                        {component_id, component_name, type,
                                         covered_by}  ← the matching owned item
        missing         (list[dict])  – components still to purchase:
                                        {component_id, component_name, type,
                                         search_keywords}
        owned_count     (int)   – number of components already covered
        missing_count   (int)   – number of components still needed
    """
    if not costume:
        raise ValueError("Costume must not be empty.")

    components = costume.get("components", [])

    # Build a map: component_type → list of component dicts with that type
    # (a costume can have multiple components of the same type in theory)
    from collections import defaultdict
    type_to_components: dict[str, list[dict]] = defaultdict(list)
    for comp in components:
        type_to_components[comp["type"]].append(comp)

    # Remaining uncovered component types (mutable as we match)
    uncovered_types: dict[str, list[dict]] = {t: list(cs) for t, cs in type_to_components.items()}

    mappings = _load_owned_items_map()
    owned_matches: list[dict] = []

    for item_desc in owned_items:
        item_lower = item_desc.lower().strip()
        types_this_item_covers: set[str] = set()

        # Find which types this owned item covers
        for mapping in mappings:
            for keyword in mapping.get("keywords", []):
                if keyword in item_lower:
                    for t in mapping.get("covers_types", []):
                        types_this_item_covers.add(t)
                    break

        # For each covered type, pop one component from uncovered (if any)
        for t in types_this_item_covers:
            if t in uncovered_types and uncovered_types[t]:
                comp = uncovered_types[t].pop(0)
                owned_matches.append({
                    "component_id":   comp["id"],
                    "component_name": comp["name"],
                    "type":           comp["type"],
                    "covered_by":     item_desc,
                })
                # Remove the type key entirely once all its components are covered
                if not uncovered_types[t]:
                    del uncovered_types[t]

    # Remaining uncovered components → missing list
    missing: list[dict] = []
    for comp in components:
        # Check if this specific component was NOT matched
        already_covered_ids = {m["component_id"] for m in owned_matches}
        if comp["id"] not in already_covered_ids:
            missing.append({
                "component_id":   comp["id"],
                "component_name": comp["name"],
                "type":           comp["type"],
                "search_keywords": comp.get("search_keywords", []),
            })

    return {
        "costume_id":    costume["id"],
        "costume_name":  costume["name"],
        "owned_matches": owned_matches,
        "missing":       missing,
        "owned_count":   len(owned_matches),
        "missing_count": len(missing),
    }
