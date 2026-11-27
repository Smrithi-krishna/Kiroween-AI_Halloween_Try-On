"""
tests/test_optimizer.py
-----------------------
pytest tests for budget.backend.services.optimizer.optimise_outfit
"""

import sys
from pathlib import Path

import pytest

# ---------------------------------------------------------------------------
# Make the backend package importable when running from the module root or
# from the repo root without an installed package.
# ---------------------------------------------------------------------------
sys.path.insert(0, str(Path(__file__).parent.parent))

from backend.services.optimizer import optimise_outfit


# ── Helpers ──────────────────────────────────────────────────────────────────

def make_component(component_id, options):
    """Build a component dict with the given options list."""
    return {"component_id": component_id, "options": options}


def make_option(title, price, score, store="Amazon", currency="USD"):
    """Build an option dict."""
    return {
        "title":            title,
        "price":            price,
        "similarity_score": score,
        "store":            store,
        "currency":         currency,
        "image":            "",
        "url":              "",
    }


def chosen_ids(result):
    """Return the list of component_ids from the outfit."""
    return [o["component_id"] for o in result["outfit"]]


def chosen_titles(result):
    """Return the list of titles from the outfit."""
    return [o["title"] for o in result["outfit"]]


# ── Basic correctness ─────────────────────────────────────────────────────────

def test_single_component_picks_highest_score_within_budget():
    """With one component and two affordable options, pick the higher score."""
    components = [
        make_component("hat", [
            make_option("Cheap Hat",  5.00, 0.6),
            make_option("Better Hat", 8.00, 0.9),
        ])
    ]
    result = optimise_outfit(50.0, components)

    assert result["within_budget"] is True
    assert result["outfit"][0]["title"] == "Better Hat"
    assert result["total_cost"] == 8.00


def test_two_components_maximises_total_score():
    """Pick the combo with the highest combined score within budget."""
    components = [
        make_component("cape", [
            make_option("Budget Cape",  10.0, 0.5),
            make_option("Premium Cape", 30.0, 0.9),
        ]),
        make_component("mask", [
            make_option("Budget Mask",  10.0, 0.6),
            make_option("Premium Mask", 25.0, 0.95),
        ]),
    ]
    # Budget 40: Premium Cape (30) + Budget Mask (10) = 40 → score 1.5
    # Budget 40: Budget Cape (10) + Premium Mask (25) = 35 → score 1.45
    result = optimise_outfit(40.0, components)

    assert result["within_budget"] is True
    assert result["total_cost"] <= 40.0
    # Expect premium cape + budget mask (score 1.5)
    titles = chosen_titles(result)
    assert "Premium Cape" in titles
    assert "Budget Mask" in titles


def test_exact_budget_boundary_accepted():
    """An outfit whose total equals the budget exactly must be within_budget."""
    components = [
        make_component("top", [make_option("Exact Top", 25.00, 0.8)]),
        make_component("hat", [make_option("Exact Hat", 25.00, 0.8)]),
    ]
    result = optimise_outfit(50.0, components)

    assert result["within_budget"] is True
    assert result["total_cost"] == 50.0


def test_total_cost_matches_sum_of_chosen_prices():
    """total_cost must equal the sum of chosen option prices."""
    components = [
        make_component("cape", [
            make_option("Cape A", 12.50, 0.7),
            make_option("Cape B", 18.00, 0.85),
        ]),
        make_component("mask", [
            make_option("Mask A", 9.99, 0.65),
            make_option("Mask B", 14.00, 0.80),
        ]),
        make_component("accessory", [
            make_option("Acc A", 5.00, 0.5),
        ]),
    ]
    result = optimise_outfit(100.0, components)

    expected_total = sum(o["price"] for o in result["outfit"])
    assert round(result["total_cost"], 2) == round(expected_total, 2)


def test_outfit_has_one_entry_per_component():
    """Outfit must contain exactly one option per input component."""
    components = [
        make_component("hat",       [make_option("H1", 10, 0.7), make_option("H2", 20, 0.9)]),
        make_component("cape",      [make_option("C1", 15, 0.6), make_option("C2", 25, 0.8)]),
        make_component("accessory", [make_option("A1",  5, 0.5)]),
    ]
    result = optimise_outfit(100.0, components)

    cids = chosen_ids(result)
    assert sorted(cids) == sorted(["hat", "cape", "accessory"])


# ── Over-budget fallback ──────────────────────────────────────────────────────

def test_over_budget_returns_within_budget_false():
    """When nothing fits, within_budget must be False."""
    components = [
        make_component("cape", [make_option("Expensive Cape", 100.0, 0.9)]),
        make_component("mask", [make_option("Expensive Mask", 100.0, 0.9)]),
    ]
    result = optimise_outfit(50.0, components)

    assert result["within_budget"] is False


def test_over_budget_fallback_is_cheapest_per_component():
    """The fallback outfit must pick the cheapest option from each component."""
    components = [
        make_component("cape", [
            make_option("Cheap Cape",    80.0, 0.5),
            make_option("Pricier Cape", 120.0, 0.9),
        ]),
        make_component("hat", [
            make_option("Cheap Hat",    60.0, 0.4),
            make_option("Pricier Hat",  90.0, 0.85),
        ]),
    ]
    # Budget 100: cheapest combo = 80 + 60 = 140 > 100 → fallback
    result = optimise_outfit(100.0, components)

    assert result["within_budget"] is False
    titles = chosen_titles(result)
    assert "Cheap Cape" in titles
    assert "Cheap Hat" in titles


def test_over_budget_total_cost_is_sum_of_cheapest():
    """Fallback total_cost must equal the sum of the cheapest prices."""
    components = [
        make_component("top", [
            make_option("T-cheap", 200.0, 0.4),
            make_option("T-pricey", 300.0, 0.9),
        ]),
        make_component("accessory", [
            make_option("A-cheap",  150.0, 0.5),
            make_option("A-pricey", 250.0, 0.95),
        ]),
    ]
    result = optimise_outfit(100.0, components)

    assert result["within_budget"] is False
    assert result["total_cost"] == round(200.0 + 150.0, 2)


# ── Alternatives ──────────────────────────────────────────────────────────────

def test_alternatives_do_not_include_chosen_options():
    """No chosen option should appear in alternatives (matched by component_id+title)."""
    components = [
        make_component("cape", [
            make_option("Cape A", 10.0, 0.6),
            make_option("Cape B", 20.0, 0.9),
        ]),
        make_component("mask", [
            make_option("Mask A", 10.0, 0.7),
            make_option("Mask B", 15.0, 0.85),
        ]),
    ]
    result = optimise_outfit(100.0, components)

    chosen_set = {(o["component_id"], o["title"]) for o in result["outfit"]}
    for alt in result["alternatives"]:
        key = (alt["component_id"], alt["title"])
        assert key not in chosen_set


def test_alternatives_cover_all_non_chosen_options():
    """Every option that wasn't chosen must appear in alternatives."""
    opts_cape = [make_option(f"Cape {i}", i * 5 + 5, 0.5 + i * 0.1) for i in range(3)]
    opts_hat  = [make_option(f"Hat {i}",  i * 4 + 4, 0.4 + i * 0.15) for i in range(3)]
    components = [
        make_component("cape", opts_cape),
        make_component("hat",  opts_hat),
    ]
    result = optimise_outfit(100.0, components)

    # Total options = 6; outfit = 2 chosen → 4 alternatives
    assert len(result["alternatives"]) == 4


# ── Zero budget ───────────────────────────────────────────────────────────────

def test_zero_budget_triggers_fallback():
    """A zero budget can never be satisfied (unless all options are free)."""
    components = [
        make_component("cape", [make_option("Any Cape", 10.0, 0.8)]),
    ]
    result = optimise_outfit(0.0, components)

    assert result["within_budget"] is False


def test_zero_budget_free_options_accepted():
    """If all options are free, a zero budget should be satisfied."""
    components = [
        make_component("badge", [make_option("Free Badge", 0.0, 0.7)]),
    ]
    result = optimise_outfit(0.0, components)

    assert result["within_budget"] is True
    assert result["total_cost"] == 0.0


# ── Tie-breaking ──────────────────────────────────────────────────────────────

def test_equal_score_picks_either_valid_option():
    """When two options share the same score, any of them is a valid pick."""
    components = [
        make_component("hat", [
            make_option("Hat A", 10.0, 0.75),
            make_option("Hat B", 15.0, 0.75),
        ])
    ]
    result = optimise_outfit(50.0, components)

    assert result["within_budget"] is True
    assert result["outfit"][0]["similarity_score"] == 0.75


# ── Validation errors ─────────────────────────────────────────────────────────

def test_negative_budget_raises():
    components = [make_component("hat", [make_option("H", 5.0, 0.5)])]
    with pytest.raises(ValueError, match="Budget must be non-negative"):
        optimise_outfit(-1.0, components)


def test_empty_components_raises():
    with pytest.raises(ValueError, match="empty"):
        optimise_outfit(100.0, [])


def test_component_with_no_options_raises():
    components = [make_component("hat", [])]
    with pytest.raises(ValueError, match="no options"):
        optimise_outfit(100.0, components)


def test_missing_component_id_raises():
    components = [{"options": [make_option("H", 5.0, 0.5)]}]
    with pytest.raises(ValueError, match="component_id"):
        optimise_outfit(100.0, components)


def test_option_missing_price_raises():
    components = [
        make_component("hat", [{"title": "H", "similarity_score": 0.5}])
    ]
    with pytest.raises(ValueError, match="missing 'price'"):
        optimise_outfit(100.0, components)


def test_option_missing_score_raises():
    components = [
        make_component("hat", [{"title": "H", "price": 5.0}])
    ]
    with pytest.raises(ValueError, match="missing 'similarity_score'"):
        optimise_outfit(100.0, components)


def test_option_score_out_of_range_raises():
    components = [
        make_component("hat", [make_option("H", 5.0, 1.5)])
    ]
    with pytest.raises(ValueError, match="outside \\[0, 1\\]"):
        optimise_outfit(100.0, components)


def test_option_negative_price_raises():
    components = [
        make_component("hat", [make_option("H", -5.0, 0.5)])
    ]
    with pytest.raises(ValueError, match="negative price"):
        optimise_outfit(100.0, components)


# ── Multi-component stress ────────────────────────────────────────────────────

def test_five_components_all_chosen_within_budget():
    """A five-component outfit with generous budget should always be within budget."""
    import random
    random.seed(42)
    components = []
    for i in range(5):
        opts = [
            make_option(f"C{i}-opt{j}", round(5 + j * 3.5, 2), round(0.4 + j * 0.15, 2))
            for j in range(4)
        ]
        components.append(make_component(f"comp_{i}", opts))

    result = optimise_outfit(500.0, components)

    assert result["within_budget"] is True
    assert len(result["outfit"]) == 5
    assert result["total_cost"] <= 500.0
