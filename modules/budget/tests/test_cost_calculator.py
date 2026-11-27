"""
tests/test_cost_calculator.py
-----------------------------
pytest tests for budget.backend.services.cost_calculator.total_cost
"""

import sys
from pathlib import Path

import pytest

# ---------------------------------------------------------------------------
# Make the backend package importable when running pytest from the module root
# or from the repo root (without an installed package).
# ---------------------------------------------------------------------------
sys.path.insert(0, str(Path(__file__).parent.parent))

from backend.services.cost_calculator import total_cost


# ── Fixtures ────────────────────────────────────────────────────────────────

def make_option(component_id, price, currency="USD", title="", store="Amazon"):
    """Helper to build a minimal product option dict."""
    return {
        "component_id": component_id,
        "title":        title or f"{component_id} product",
        "price":        price,
        "currency":     currency,
        "store":        store,
    }


# ── Basic behaviour ──────────────────────────────────────────────────────────

def test_empty_list_returns_zero():
    """An empty selection should return a zero total with no breakdown."""
    result = total_cost([])
    assert result["total"] == 0.0
    assert result["currency"] == ""
    assert result["breakdown"] == []


def test_single_item_total():
    """A single item's total equals its price."""
    opts = [make_option("vampire_cape", 18.99)]
    result = total_cost(opts)
    assert result["total"] == 18.99
    assert result["currency"] == "USD"
    assert len(result["breakdown"]) == 1


def test_multiple_items_sum_correctly():
    """Total should be the precise sum of all item prices."""
    opts = [
        make_option("vampire_cape",      18.99),
        make_option("vampire_top",       24.50),
        make_option("vampire_accessory",  9.99),
    ]
    result = total_cost(opts)
    assert result["total"] == round(18.99 + 24.50 + 9.99, 2)
    assert len(result["breakdown"]) == 3


def test_breakdown_contains_correct_fields():
    """Every breakdown entry must include all expected keys."""
    opts = [make_option("witch_hat", 12.99, store="Flipkart")]
    result = total_cost(opts)
    entry = result["breakdown"][0]

    assert entry["component_id"] == "witch_hat"
    assert entry["price"] == 12.99
    assert entry["currency"] == "USD"
    assert entry["store"] == "Flipkart"
    assert entry["is_owned"] is False


def test_is_owned_always_false():
    """is_owned must be False for every entry — owned items are filtered upstream."""
    opts = [
        make_option("ghost_mask",  9.99),
        make_option("ghost_top",  14.00),
    ]
    result = total_cost(opts)
    assert all(entry["is_owned"] is False for entry in result["breakdown"])


def test_currency_taken_from_first_item():
    """The top-level currency should match the first item's currency."""
    opts = [
        make_option("skeleton_mask", 449.0, currency="INR"),
        make_option("skeleton_top",  599.0, currency="INR"),
    ]
    result = total_cost(opts)
    assert result["currency"] == "INR"
    assert result["total"] == round(449.0 + 599.0, 2)


def test_prices_rounded_to_two_decimal_places():
    """Floating-point prices are rounded to 2 dp in both total and breakdown."""
    opts = [
        make_option("pumpkin_knight_hat", 10.001),
        make_option("pumpkin_knight_top", 20.005),
    ]
    result = total_cost(opts)
    assert result["total"] == round(10.001 + 20.005, 2)
    for entry in result["breakdown"]:
        assert entry["price"] == round(entry["price"], 2)


def test_integer_prices_accepted():
    """Prices supplied as int should be coerced to float without error."""
    opts = [make_option("eldritch_mage_hat", 35)]
    result = total_cost(opts)
    assert result["total"] == 35.0


def test_string_numeric_price_accepted():
    """A price passed as a numeric string should be coerced successfully."""
    opts = [make_option("witch_cape", "22.50")]
    result = total_cost(opts)
    assert result["total"] == 22.50


# ── Error handling ───────────────────────────────────────────────────────────

def test_missing_component_id_raises():
    """An item without component_id must raise ValueError."""
    opts = [{"title": "Mystery Item", "price": 10.0, "currency": "USD", "store": "Amazon"}]
    with pytest.raises(ValueError, match="component_id"):
        total_cost(opts)


def test_missing_price_raises():
    """An item without price must raise ValueError."""
    opts = [{"component_id": "dark_fairy_hat", "currency": "USD", "store": "Amazon"}]
    with pytest.raises(ValueError, match="price"):
        total_cost(opts)


def test_non_numeric_price_raises():
    """A non-numeric price string must raise ValueError."""
    opts = [make_option("candy_witch_hat", "free")]
    with pytest.raises(ValueError, match="non-numeric price"):
        total_cost(opts)


def test_negative_price_raises():
    """A negative price must raise ValueError."""
    opts = [make_option("skeleton_accessory", -5.0)]
    with pytest.raises(ValueError, match="negative price"):
        total_cost(opts)


def test_zero_price_is_valid():
    """A price of zero (e.g. a free/owned item included by mistake) is allowed."""
    opts = [make_option("ghost_accessory", 0.0)]
    result = total_cost(opts)
    assert result["total"] == 0.0


# ── Large / mixed data ───────────────────────────────────────────────────────

def test_large_set_total():
    """Total across many items matches manual sum."""
    prices = [5.99, 12.50, 8.00, 22.99, 3.49, 17.75, 6.00]
    opts = [make_option(f"item_{i}", p) for i, p in enumerate(prices)]
    result = total_cost(opts)
    assert result["total"] == round(sum(prices), 2)
    assert len(result["breakdown"]) == len(prices)
