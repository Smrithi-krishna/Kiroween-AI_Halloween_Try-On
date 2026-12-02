"""
Backend tests for Product Discovery & Price Comparison.
Run from modules/shopping/products/backend:  python -m pytest -v
"""

import os
import sys
from urllib.parse import urlparse

import pytest
from fastapi.testclient import TestClient

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from main import app  # noqa: E402
from routes.products import SAMPLE_COSTUMES  # noqa: E402
from services import product_search as ps  # noqa: E402

client = TestClient(app)

VAMPIRE = SAMPLE_COSTUMES[0]
MERCHANT_HOSTS = {
    "www.amazon.in", "www.flipkart.com", "www.myntra.com", "www.meesho.com", "www.ajio.com",
}


def _search(body=None, **params):
    return client.post("/api/products/search", json=body or VAMPIRE, params=params)


@pytest.fixture(autouse=True)
def _default_provider(monkeypatch):
    monkeypatch.delenv("PRODUCT_PROVIDER", raising=False)


# ── Health and samples ────────────────────────────────────────────────────────

def test_health_reports_mock_source():
    res = client.get("/api/health")
    assert res.status_code == 200
    assert res.json() == {"status": "ok", "data_source": "mock", "is_live": False, "currency": "INR"}


def test_samples_use_person_2a_fields():
    res = client.get("/api/products/samples")
    assert res.status_code == 200
    for costume in res.json()["costumes"]:
        assert {"costume_id", "name", "aesthetic", "components"} <= set(costume)
        for comp in costume["components"]:
            assert {"id", "name", "type", "search_keywords"} <= set(comp)


# ── Successful search ─────────────────────────────────────────────────────────

def test_search_returns_component_wise_results():
    res = _search()
    assert res.status_code == 200
    body = res.json()
    assert body["costume_id"] == "vampire"
    assert body["currency"] == "INR"
    assert [c["component_id"] for c in body["components"]] == [c["id"] for c in VAMPIRE["components"]]
    for comp in body["components"]:
        assert comp["products"], f"no products for {comp['component_id']}"
        assert comp["recommended_product_id"] in {p["product_id"] for p in comp["products"]}
        for p in comp["products"]:
            assert p["title"] and p["best_merchant"]
            assert isinstance(p["best_price_inr"], int) and p["best_price_inr"] > 0
            assert p["currency"] == "INR"
            assert ps.MIN_RELEVANCE <= p["relevance"] <= 1.0


def test_mock_data_is_clearly_labelled_and_never_live():
    body = _search().json()
    assert body["data_source"] == "mock"
    assert body["is_live"] is False
    assert "not live" in body["disclaimer"].lower()
    for comp in body["components"]:
        for p in comp["products"] + comp["alternatives"]:
            assert p["is_mock"] is True
            for offer in p["price_comparison"]["offers"]:
                assert offer["is_live_listing"] is False
                assert offer["link_type"] == "merchant_search"
                url = urlparse(offer["url"])
                assert url.scheme == "https" and url.netloc in MERCHANT_HOSTS


def test_accepts_raw_person_2a_catalogue_entry():
    """2A's catalogue uses "id" for the costume and may carry extra fields."""
    raw = {
        "id": "witch", "name": "Shadow Witch", "aesthetic": "Gothic", "thumbnail": "x.png",
        "components": [{"id": "witch_hat", "name": "Witch Hat", "type": "hat",
                        "search_keywords": ["witch hat"], "notes": "ignored"}],
    }
    res = _search(raw)
    assert res.status_code == 200
    body = res.json()
    assert body["costume_id"] == "witch"
    assert body["aesthetic"] == "gothic"
    assert "witch" in body["components"][0]["products"][0]["title"].lower()


def test_results_are_deterministic():
    assert _search().json() == _search().json()


# ── Sorting ───────────────────────────────────────────────────────────────────

def test_sort_by_relevance_is_default():
    for comp in _search().json()["components"]:
        scores = [p["relevance"] for p in comp["products"]]
        assert scores == sorted(scores, reverse=True)
        assert comp["products"][0]["product_id"] == comp["recommended_product_id"]


@pytest.mark.parametrize("sort,reverse", [("price_asc", False), ("price_desc", True)])
def test_sort_by_price(sort, reverse):
    body = _search(sort=sort).json()
    assert body["sort"] == sort
    for comp in body["components"]:
        prices = [p["best_price_inr"] for p in comp["products"]]
        assert prices == sorted(prices, reverse=reverse)


def test_sorting_changes_order_not_the_recommendation():
    by_rel = _search().json()["components"][0]
    by_price = _search(sort="price_asc").json()["components"][0]
    assert by_rel["recommended_product_id"] == by_price["recommended_product_id"]
    assert {p["product_id"] for p in by_rel["products"]} == {p["product_id"] for p in by_price["products"]}


def test_max_results_limits_listings():
    for comp in _search(max_results=2).json()["components"]:
        assert len(comp["products"]) <= 2


# ── Price comparison ──────────────────────────────────────────────────────────

def test_price_comparison_across_merchants():
    for comp in _search().json()["components"]:
        for p in comp["products"]:
            pc = p["price_comparison"]
            offers = pc["offers"]
            prices = [o["price_inr"] for o in offers]
            assert pc["merchant_count"] == len(offers) >= 2
            assert len({o["merchant"] for o in offers}) == len(offers)
            assert prices == sorted(prices)
            assert pc["lowest_price_inr"] == prices[0] == p["best_price_inr"]
            assert pc["highest_price_inr"] == prices[-1]
            assert pc["price_spread_inr"] == prices[-1] - prices[0]
            assert offers[0]["is_lowest"] is True
            assert offers[0]["merchant"] == p["best_merchant"]
            for o in offers:
                assert o["difference_from_lowest_inr"] == o["price_inr"] - prices[0]


def test_merchant_comparison_lists_each_merchant_once_cheapest_first():
    for comp in _search().json()["components"]:
        mc = comp["merchant_comparison"]
        assert len({m["merchant"] for m in mc}) == len(mc)
        assert [m["lowest_price_inr"] for m in mc] == sorted(m["lowest_price_inr"] for m in mc)


# ── Alternatives ──────────────────────────────────────────────────────────────

def test_alternatives_are_cheaper_with_correct_differences():
    body = _search().json()
    found = 0
    for comp in body["components"]:
        rec = next(p for p in comp["products"] if p["product_id"] == comp["recommended_product_id"])
        for alt in comp["alternatives"]:
            found += 1
            assert alt["product_id"] != rec["product_id"]
            assert alt["compared_to_product_id"] == rec["product_id"]
            assert alt["best_price_inr"] < rec["best_price_inr"]
            assert alt["price_difference_inr"] == rec["best_price_inr"] - alt["best_price_inr"]
            assert alt["savings_percent"] == round(100 * alt["price_difference_inr"] / rec["best_price_inr"], 1)
            assert alt["relevance"] >= ps.ALTERNATIVE_MIN_RELEVANCE
        prices = [a["best_price_inr"] for a in comp["alternatives"]]
        assert prices == sorted(prices)
    assert found > 0, "vampire sample should produce at least one cheaper alternative"


def test_alternatives_limit_zero_disables_them():
    for comp in _search(alternatives_limit=0).json()["components"]:
        assert comp["alternatives"] == []


def test_summary_totals_are_consistent():
    body = _search().json()
    s = body["summary"]
    assert s["component_count"] == len(VAMPIRE["components"])
    assert s["potential_savings_inr"] == s["recommended_total_inr"] - s["cheapest_alternative_total_inr"]
    assert s["potential_savings_inr"] >= 0


def test_budget_handoff_matches_person_3_plan_input():
    body = _search().json()
    handoff = body["budget_handoff"]
    assert {c["component_id"] for c in handoff} == {c["component_id"] for c in body["components"]}
    for comp in handoff:
        assert comp["options"]
        for opt in comp["options"]:
            assert {"title", "price", "similarity_score", "currency", "store", "image", "url"} <= set(opt)
            assert 0 <= opt["similarity_score"] <= 1
            assert opt["currency"] == "INR"
            assert opt["is_mock"] is True


def test_budget_handoff_only_offers_close_substitutes():
    """The optimiser may choose any option, so loose matches must not be offered."""
    body = _search().json()
    for comp, handoff in zip(body["components"], body["budget_handoff"]):
        rec = next(p for p in comp["products"] if p["product_id"] == comp["recommended_product_id"])
        titles = [o["title"] for o in handoff["options"]]
        assert rec["title"] in titles
        for opt in handoff["options"]:
            assert opt["title"] == rec["title"] or opt["similarity_score"] >= ps.ALTERNATIVE_MIN_RELEVANCE


# ── Unknown types and no matches ──────────────────────────────────────────────

def test_unknown_type_searches_all_categories():
    body = {"costume_id": "doll", "name": "Haunted Doll", "aesthetic": "horror",
            "components": [{"id": "doll_hair", "name": "Blonde Braided Wig", "type": "hairpiece",
                            "search_keywords": ["blonde braids wig"]}]}
    comp = _search(body).json()["components"][0]
    assert comp["products"][0]["title"].startswith("Blonde Braided")


def test_component_with_no_matches_returns_message():
    body = {"costume_id": "x", "name": "Space Suit", "aesthetic": "scifi",
            "components": [{"id": "helmet", "name": "Astronaut Visor", "type": "spaceware",
                            "search_keywords": ["nasa visor"]}]}
    res = _search(body)
    assert res.status_code == 200
    comp = res.json()["components"][0]
    assert comp["products"] == [] and comp["alternatives"] == []
    assert comp["recommended_product_id"] is None
    assert "No matching products" in comp["message"]
    assert res.json()["budget_handoff"] == []


# ── Validation ────────────────────────────────────────────────────────────────

@pytest.mark.parametrize("body,field", [
    ({"name": "V", "aesthetic": "g", "components": [{"id": "a", "name": "A"}]}, "costume_id"),
    ({"costume_id": "v", "aesthetic": "g", "components": [{"id": "a", "name": "A"}]}, "name"),
    ({"costume_id": "v", "name": "V", "components": [{"id": "a", "name": "A"}]}, "aesthetic"),
    ({"costume_id": "v", "name": "V", "aesthetic": "g"}, "components"),
    ({"costume_id": "v", "name": "V", "aesthetic": "g", "components": []}, "components"),
    ({"costume_id": "v", "name": "V", "aesthetic": "g", "components": [{"name": "A"}]}, "components.0.id"),
    ({"costume_id": "bad id!", "name": "V", "aesthetic": "g", "components": [{"id": "a", "name": "A"}]}, "costume_id"),
    ({"costume_id": "v", "name": "   ", "aesthetic": "g", "components": [{"id": "a", "name": "A"}]}, "name"),
])
def test_invalid_costume_is_rejected(body, field):
    res = _search(body)
    assert res.status_code == 422
    data = res.json()
    assert data["error"].startswith("Invalid request")
    assert any(d["field"].startswith(field) for d in data["details"]), data["details"]


def test_duplicate_component_ids_are_rejected():
    body = {**VAMPIRE, "components": [VAMPIRE["components"][0], VAMPIRE["components"][0]]}
    res = _search(body)
    assert res.status_code == 422
    assert "duplicate component ids" in res.json()["error"]


def test_too_many_components_are_rejected():
    comps = [{"id": f"c{i}", "name": f"Item {i}"} for i in range(21)]
    res = _search({"costume_id": "v", "name": "V", "aesthetic": "g", "components": comps})
    assert res.status_code == 422


@pytest.mark.parametrize("params", [{"sort": "cheapest"}, {"max_results": 0},
                                    {"max_results": 21}, {"alternatives_limit": 6}])
def test_invalid_query_params_are_rejected(params):
    assert _search(**params).status_code == 422


def test_non_json_body_is_rejected():
    res = client.post("/api/products/search", content=b"not json",
                      headers={"Content-Type": "application/json"})
    assert res.status_code == 422


# ── Provider modularity ───────────────────────────────────────────────────────

def test_unknown_provider_returns_503(monkeypatch):
    monkeypatch.setenv("PRODUCT_PROVIDER", "serpapi")
    res = _search()
    assert res.status_code == 503
    assert "Unknown PRODUCT_PROVIDER" in res.json()["error"]
    assert client.get("/api/health").status_code == 503


def test_a_new_provider_plugs_into_the_same_pipeline():
    class FakeLiveProvider(ps.ProductProvider):
        name, is_live, disclaimer = "fake-live", True, None

        def find_candidates(self, query):
            return [ps.CandidateProduct(
                product_id="p1", title="Vampire Cape", component_type="cape",
                tags=("vampire", "cape"), is_mock=False,
                offers=(ps.Offer("Shop A", 500, "https://a.example/p1", "product_page", True),
                        ps.Offer("Shop B", 450, "https://b.example/p1", "product_page", True)),
            )]

    result = ps.search_costume(
        {"costume_id": "v", "name": "V", "aesthetic": "gothic",
         "components": [{"id": "cape", "name": "Vampire Cape", "type": "cape"}]},
        provider=FakeLiveProvider(),
    )
    assert result["data_source"] == "fake-live" and result["is_live"] is True
    product = result["components"][0]["products"][0]
    assert product["is_mock"] is False
    assert product["best_merchant"] == "Shop B" and product["best_price_inr"] == 450
