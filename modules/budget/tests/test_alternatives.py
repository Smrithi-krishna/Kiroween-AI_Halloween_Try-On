"""
tests/test_alternatives.py
--------------------------
pytest tests for budget.backend.services.alternatives:
    - suggest_alternative_costumes()
    - recreate_with_owned()
"""

import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).parent.parent))

from backend.services.alternatives import (
    suggest_alternative_costumes,
    recreate_with_owned,
)


# ── Shared fixtures ───────────────────────────────────────────────────────────

def make_component(id_, name, type_, keywords=None):
    return {
        "id": id_,
        "name": name,
        "type": type_,
        "search_keywords": keywords or [],
    }


def make_costume(id_, name, aesthetic, components):
    return {"id": id_, "name": name, "aesthetic": aesthetic, "components": components}


def make_product_entry(component_id, prices):
    """Build a products list entry with one option per price."""
    return {
        "component_id": component_id,
        "options": [{"price": p, "title": f"Option {p}"} for p in prices],
    }


# ── Catalogue used across suggest_* tests ────────────────────────────────────

VAMPIRE = make_costume("vampire", "Vampire Lord", "gothic", [
    make_component("vampire_cape",      "Cape",     "cape"),
    make_component("vampire_top",       "Shirt",    "top"),
    make_component("vampire_accessory", "Fangs",    "accessory"),
])

WITCH = make_costume("witch", "Shadow Witch", "gothic", [
    make_component("witch_hat",       "Hat",   "hat"),
    make_component("witch_cape",      "Cloak", "cape"),
    make_component("witch_accessory", "Broom", "accessory"),
])

SKELETON = make_costume("skeleton", "Bone Reaper", "horror", [
    make_component("skeleton_mask", "Skull Mask", "mask"),
    make_component("skeleton_top",  "Bodysuit",   "top"),
    make_component("skeleton_scythe", "Scythe",   "accessory"),
])

CANDY_WITCH = make_costume("candy_witch", "Candy Witch", "cute", [
    make_component("candy_hat",       "Pastel Hat", "hat"),
    make_component("candy_top",       "Candy Dress","top"),
    make_component("candy_accessory", "Lollipop",   "accessory"),
])

ALL_COSTUMES = [VAMPIRE, WITCH, SKELETON, CANDY_WITCH]

# Products: vampire components cost 20+25+10=55; witch 12+15+8=35;
#           skeleton 9+18+14=41; candy_witch 11+22+7=40
PRODUCTS = [
    make_product_entry("vampire_cape",      [20.0]),
    make_product_entry("vampire_top",       [25.0]),
    make_product_entry("vampire_accessory", [10.0]),
    make_product_entry("witch_hat",         [12.0]),
    make_product_entry("witch_cape",        [15.0]),
    make_product_entry("witch_accessory",   [8.0]),
    make_product_entry("skeleton_mask",     [9.0]),
    make_product_entry("skeleton_top",      [18.0]),
    make_product_entry("skeleton_scythe",   [14.0]),
    make_product_entry("candy_hat",         [11.0]),
    make_product_entry("candy_top",         [22.0]),
    make_product_entry("candy_accessory",   [7.0]),
]


# ═══════════════════════════════════════════════════════════════════════════════
# suggest_alternative_costumes
# ═══════════════════════════════════════════════════════════════════════════════

class TestSuggestAlternatives:

    def test_target_excluded_from_results(self):
        """The target costume must not appear in results."""
        results = suggest_alternative_costumes(100.0, ALL_COSTUMES, PRODUCTS, "vampire")
        ids = [r["id"] for r in results]
        assert "vampire" not in ids

    def test_returns_all_other_costumes(self):
        """Every costume except the target should be in results."""
        results = suggest_alternative_costumes(100.0, ALL_COSTUMES, PRODUCTS, "vampire")
        ids = {r["id"] for r in results}
        assert ids == {"witch", "skeleton", "candy_witch"}

    def test_sorted_by_combined_score_descending(self):
        """Results must be in descending combined_score order."""
        results = suggest_alternative_costumes(100.0, ALL_COSTUMES, PRODUCTS, "vampire")
        scores = [r["combined_score"] for r in results]
        assert scores == sorted(scores, reverse=True)

    def test_within_budget_flag_correct(self):
        """within_budget is True iff estimated_cost ≤ budget."""
        results = suggest_alternative_costumes(36.0, ALL_COSTUMES, PRODUCTS, "vampire")
        for r in results:
            assert r["within_budget"] == (r["estimated_cost"] <= 36.0)

    def test_estimated_cost_matches_sum_of_minimums(self):
        """estimated_cost for witch = 12 + 15 + 8 = 35."""
        results = suggest_alternative_costumes(100.0, ALL_COSTUMES, PRODUCTS, "vampire")
        witch = next(r for r in results if r["id"] == "witch")
        assert witch["estimated_cost"] == 35.0

    def test_similarity_score_between_zero_and_one(self):
        """Every similarity_score must be in [0, 1]."""
        results = suggest_alternative_costumes(100.0, ALL_COSTUMES, PRODUCTS, "vampire")
        for r in results:
            assert 0.0 <= r["similarity_score"] <= 1.0

    def test_high_overlap_costume_ranks_above_low_overlap(self):
        """A costume sharing all component types with the target should outscore
        one that shares none, all else being equal."""
        # Target: cape + top + accessory
        target = make_costume("target", "Target", "gothic", [
            make_component("t_cape",  "Cape",  "cape"),
            make_component("t_top",   "Top",   "top"),
            make_component("t_acc",   "Acc",   "accessory"),
        ])
        # High-overlap: also cape + top + accessory  → Jaccard = 3/3 = 1.0
        high = make_costume("high", "High Overlap", "gothic", [
            make_component("h_cape", "Cape", "cape"),
            make_component("h_top",  "Top",  "top"),
            make_component("h_acc",  "Acc",  "accessory"),
        ])
        # Low-overlap: hat + mask (no shared types)  → Jaccard = 0/5 = 0.0
        low = make_costume("low", "Low Overlap", "horror", [
            make_component("l_hat",  "Hat",  "hat"),
            make_component("l_mask", "Mask", "mask"),
        ])
        prods = [
            make_product_entry("h_cape", [10.0]),
            make_product_entry("h_top",  [10.0]),
            make_product_entry("h_acc",  [10.0]),
            make_product_entry("l_hat",  [10.0]),
            make_product_entry("l_mask", [10.0]),
        ]
        results = suggest_alternative_costumes(100.0, [target, high, low], prods, "target")
        rank_high = next(i for i, r in enumerate(results) if r["id"] == "high")
        rank_low  = next(i for i, r in enumerate(results) if r["id"] == "low")
        assert rank_high < rank_low

    def test_tight_budget_demotes_expensive_costumes(self):
        """With a very tight budget (< witch cost 35), cheaper skeleton (41 no,
        but candy_witch 40 no) — skeleton and candy witch both over, witch over.
        Combined score penalised for over-budget candidates."""
        results = suggest_alternative_costumes(10.0, ALL_COSTUMES, PRODUCTS, "vampire")
        # All are over budget, so within_budget should all be False
        assert all(not r["within_budget"] for r in results)
        # Scores must still be sorted
        scores = [r["combined_score"] for r in results]
        assert scores == sorted(scores, reverse=True)

    def test_result_contains_expected_keys(self):
        """Every result dict must have the documented keys."""
        expected_keys = {
            "id", "name", "aesthetic", "components",
            "estimated_cost", "within_budget", "similarity_score", "combined_score"
        }
        results = suggest_alternative_costumes(100.0, ALL_COSTUMES, PRODUCTS, "vampire")
        for r in results:
            assert expected_keys.issubset(r.keys())

    def test_unknown_target_id_still_returns_results(self):
        """An unknown target_id logs a warning but still returns all costumes."""
        results = suggest_alternative_costumes(100.0, ALL_COSTUMES, PRODUCTS, "nonexistent")
        assert len(results) == len(ALL_COSTUMES)

    def test_negative_budget_raises(self):
        with pytest.raises(ValueError, match="non-negative"):
            suggest_alternative_costumes(-10.0, ALL_COSTUMES, PRODUCTS, "vampire")

    def test_empty_costumes_raises(self):
        with pytest.raises(ValueError, match="empty"):
            suggest_alternative_costumes(100.0, [], PRODUCTS, "vampire")

    def test_no_products_data_still_returns_results(self):
        """When products list is empty, estimated_cost defaults to 0 for all."""
        results = suggest_alternative_costumes(100.0, ALL_COSTUMES, [], "vampire")
        assert len(results) == len(ALL_COSTUMES) - 1
        for r in results:
            assert r["estimated_cost"] == 0.0


# ═══════════════════════════════════════════════════════════════════════════════
# recreate_with_owned
# ═══════════════════════════════════════════════════════════════════════════════

class TestRecreateWithOwned:

    # ── Vampire costume fixture ───────────────────────────────────────────────
    # Components: cape (cape), top (top), accessory (accessory)

    def test_all_owned_nothing_missing(self):
        """If the user owns items covering every component type, missing is empty."""
        result = recreate_with_owned(VAMPIRE, ["black dress", "old cloak", "vampire fangs"])
        assert result["missing_count"] == 0
        assert result["owned_count"] == 3
        assert result["missing"] == []

    def test_nothing_owned_all_missing(self):
        """With no owned items, every component is missing."""
        result = recreate_with_owned(VAMPIRE, [])
        assert result["missing_count"] == len(VAMPIRE["components"])
        assert result["owned_count"] == 0

    def test_partial_owned_correct_missing(self):
        """Owning a cloak covers cape; top and accessory remain missing."""
        result = recreate_with_owned(VAMPIRE, ["old black cloak"])
        owned_types  = {m["type"] for m in result["owned_matches"]}
        missing_types = {m["type"] for m in result["missing"]}
        assert "cape" in owned_types
        assert "top" in missing_types
        assert "accessory" in missing_types

    def test_black_dress_covers_top(self):
        """'black dress' should cover the 'top' component."""
        result = recreate_with_owned(VAMPIRE, ["black dress"])
        owned_types = {m["type"] for m in result["owned_matches"]}
        assert "top" in owned_types

    def test_fangs_cover_accessory(self):
        """'vampire fangs' should cover the 'accessory' slot."""
        result = recreate_with_owned(VAMPIRE, ["vampire fangs"])
        owned_types = {m["type"] for m in result["owned_matches"]}
        assert "accessory" in owned_types

    def test_cloak_covers_cape(self):
        """'cloak' should cover the 'cape' component."""
        result = recreate_with_owned(VAMPIRE, ["flowing cloak"])
        owned_types = {m["type"] for m in result["owned_matches"]}
        assert "cape" in owned_types

    def test_covered_by_records_the_owned_item(self):
        """owned_matches entries must record which item covered them."""
        result = recreate_with_owned(VAMPIRE, ["old black cloak"])
        assert any(m["covered_by"] == "old black cloak" for m in result["owned_matches"])

    def test_missing_contains_search_keywords(self):
        """Missing component dicts must include search_keywords."""
        VAMPIRE_WITH_KEYWORDS = make_costume("vampire", "Vampire Lord", "gothic", [
            make_component("vampire_cape",      "Cape",  "cape",      ["vampire cape"]),
            make_component("vampire_top",       "Shirt", "top",       ["vampire shirt"]),
            make_component("vampire_accessory", "Fangs", "accessory", ["vampire fangs"]),
        ])
        result = recreate_with_owned(VAMPIRE_WITH_KEYWORDS, [])
        for m in result["missing"]:
            assert "search_keywords" in m

    def test_counts_sum_to_total_components(self):
        """owned_count + missing_count must equal the total number of components."""
        result = recreate_with_owned(VAMPIRE, ["black dress"])
        assert result["owned_count"] + result["missing_count"] == len(VAMPIRE["components"])

    def test_witch_hat_covers_hat_component(self):
        """'witch hat' covers the hat component on the Witch costume."""
        result = recreate_with_owned(WITCH, ["old witch hat"])
        owned_types = {m["type"] for m in result["owned_matches"]}
        assert "hat" in owned_types

    def test_costume_name_and_id_in_result(self):
        """Result must include costume_id and costume_name."""
        result = recreate_with_owned(VAMPIRE, [])
        assert result["costume_id"]   == "vampire"
        assert result["costume_name"] == "Vampire Lord"

    def test_duplicate_owned_item_does_not_double_cover(self):
        """Providing the same item twice must not cover two components of the same type."""
        result = recreate_with_owned(VAMPIRE, ["cloak", "cloak"])
        cape_covers = [m for m in result["owned_matches"] if m["type"] == "cape"]
        # Vampire only has one cape component; it should be covered once
        assert len(cape_covers) == 1

    def test_irrelevant_owned_item_has_no_effect(self):
        """An item with no keyword match (e.g. 'pair of socks') covers nothing."""
        result = recreate_with_owned(VAMPIRE, ["pair of socks"])
        assert result["owned_count"] == 0
        assert result["missing_count"] == len(VAMPIRE["components"])

    def test_skeleton_mask_covered_by_skull_mask(self):
        """'skull mask' in owned items covers the mask component."""
        SKEL = make_costume("skeleton", "Bone Reaper", "horror", [
            make_component("skeleton_mask", "Skull Mask", "mask"),
            make_component("skeleton_top",  "Bodysuit",   "top"),
        ])
        result = recreate_with_owned(SKEL, ["old skull mask"])
        owned_types = {m["type"] for m in result["owned_matches"]}
        assert "mask" in owned_types

    def test_empty_costume_raises(self):
        """An empty costume dict must raise ValueError."""
        with pytest.raises(ValueError, match="empty"):
            recreate_with_owned({}, ["black dress"])
